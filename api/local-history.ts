import { queryClient } from '@/api/query-client';
import { useMessageStore } from '@/store/message.strore';
import type { InfiniteData } from '@tanstack/react-query';
import type { ChannelPostPage } from '@/api/channels';

/** Remove private/group history and cached public broadcasts only on this device. */
export async function clearLocalHistory(chatId?: string, cutoff?: number) {
  const queryKey = chatId?.startsWith('channel:')
    ? ['channel-posts', chatId.slice('channel:'.length)]
    : ['channel-posts'];
  const includeChannels = !chatId || chatId.startsWith('channel:');
  const cached = includeChannels
    ? queryClient.getQueriesData<InfiniteData<ChannelPostPage>>({ queryKey })
    : [];
  const ids = cached.flatMap(
    ([, data]) =>
      data?.pages.flatMap((page) =>
        page.items
          .filter((post) => !cutoff || Date.parse(post.createdAt) <= cutoff)
          .map((post) => post.id),
      ) || [],
  );
  const write = chatId
    ? useMessageStore.getState().deleteChat(chatId, ids, cutoff)
    : useMessageStore.getState().clearHistory(ids);
  const { clearedBefore, clearedChats, deletedMessages } =
    useMessageStore.getState();
  const effectiveCutoff = Math.max(
    clearedBefore,
    chatId ? clearedChats[chatId] || 0 : 0,
  );
  if (includeChannels)
    queryClient.setQueriesData<InfiniteData<ChannelPostPage>>(
      { queryKey },
      (data) =>
        data && {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            items: page.items.filter(
              (post) =>
                !deletedMessages[post.id] &&
                Date.parse(post.createdAt) > effectiveCutoff,
            ),
          })),
        },
    );
  await write;
}
