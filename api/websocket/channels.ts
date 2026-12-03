import { ENDPOINTS } from '@/api/endpoints';
import type { Socket } from 'socket.io-client';
import { queryClient } from '@/api/query-client';
import type { ChannelPost } from '@/api/channels';
import api from '@/api/rest/client';
import useAuthStore from '@/store/account.store';

export async function syncChannelRooms(socket?: Socket) {
  if (!socket?.connected) return;
  const token = useAuthStore.getState().token;
  const { data } = await api.get<{ ids: string[]; ticket: string }>(
    ENDPOINTS.channels.subscriptions,
  );
  if (!socket.connected || useAuthStore.getState().token !== token) return;
  const result = await socket
    .timeout(10000)
    .emitWithAck('CHANNEL_SYNC', { ids: data.ids, ticket: data.ticket });
  if (!result?.success)
    throw new Error('Channel subscriptions could not be synchronized');
  return data;
}

export function cacheChannelPost(post: ChannelPost) {
  if (!post?.channelId || !post.id || Date.parse(post.expiresAt) <= Date.now())
    return;
  queryClient.setQueriesData(
    { queryKey: ['channel-posts', post.channelId] },
    (current: any) => {
      if (!current?.pages) return current;
      if (
        current.pages.some((page: any) =>
          page.items.some((item: ChannelPost) => item.id === post.id),
        )
      )
        return current;
      return {
        ...current,
        pages: current.pages.map((page: any, index: number) =>
          index === 0 ? { ...page, items: [post, ...page.items] } : page,
        ),
      };
    },
  );
}
export function removeChannel(channelId: string) {
  queryClient.removeQueries({ queryKey: ['channel-posts', channelId] });
  queryClient.setQueriesData({ queryKey: ['channel', channelId] }, () => null);
  void queryClient.invalidateQueries({ queryKey: ['channels'] });
}
export function pruneChannelPosts(now = Date.now()) {
  queryClient.setQueriesData({ queryKey: ['channel-posts'] }, (current: any) =>
    current?.pages
      ? {
          ...current,
          pages: current.pages.map((page: any) => ({
            ...page,
            items: page.items.filter(
              (post: ChannelPost) => Date.parse(post.expiresAt) > now,
            ),
          })),
        }
      : current,
  );
}
export function listenChannels(socket: Socket) {
  let renewal: ReturnType<typeof setInterval> | undefined;
  const sync = () => {
    void syncChannelRooms(socket).catch(() => {});
  };
  socket.on('CHANNEL_POST', cacheChannelPost);
  socket.on('connect', () => {
    sync();
    if (renewal) clearInterval(renewal);
    renewal = setInterval(sync, 240000);
    void queryClient.invalidateQueries({ queryKey: ['channels'] });
    void queryClient.invalidateQueries({ queryKey: ['channel-posts'] });
  });
  socket.on('CHANNEL_SYNC_REQUIRED', sync);
  socket.on('disconnect', () => {
    if (renewal) clearInterval(renewal);
    renewal = undefined;
  });
}
