import { ENDPOINTS } from '@/api/endpoints';
import type { Socket } from 'socket.io-client';
import { queryClient } from '@/api/query-client';
import type { ChannelPost } from '@/api/channels';
import api from '@/api/rest/client';
import useAuthStore from '@/store/account.store';

/**
 * Fetch a signed subscription snapshot and synchronize socket rooms, aborting if the account token changes mid-request.
 *
 * @param [socket] - Socket connection whose channel rooms should be synchronized.
 * @returns The subscription snapshot, or undefined if no current connection remains.
 */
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

/**
 * Prepend a new, unexpired channel post to matching cached first pages without duplicating its message ID.
 *
 * @param post - Incoming public channel post.
 * @returns No value; updates the associated state or resources.
 */
export function cacheChannelPost(post: ChannelPost) {
  const shouldIgnoreChannelPost =
    !post?.channelId || !post.id || Date.parse(post.expiresAt) <= Date.now();

  if (shouldIgnoreChannelPost) return;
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
/**
 * Remove cached posts and profile data for a channel and invalidate channel listings.
 *
 * @param channelId - Channel identifier.
 * @returns No value; updates the associated state or resources.
 */
export function removeChannel(channelId: string) {
  queryClient.removeQueries({ queryKey: ['channel-posts', channelId] });
  queryClient.setQueriesData({ queryKey: ['channel', channelId] }, () => null);
  void queryClient.invalidateQueries({ queryKey: ['channels'] });
}
/**
 * Remove expired channel posts from cached history pages.
 *
 * @param [now=Date.now()] - Current time in milliseconds since the Unix epoch.
 * @returns No value; updates the associated state or resources.
 */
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
/**
 * Register channel-post listeners and renew signed subscription snapshots while connected.
 *
 * @param socket - Socket connection receiving channel events.
 * @returns No value; updates the associated state or resources.
 */
export function listenChannels(socket: Socket) {
  let renewal: ReturnType<typeof setInterval> | undefined;
  /**
   * Request channel-room synchronization and leave transient failures for a later retry.
   *
   * @returns No value; updates the associated state or resources.
   */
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
