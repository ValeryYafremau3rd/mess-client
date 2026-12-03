import { useEffect, useState } from 'react';
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { router } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import useAuthStore from '@/store/account.store';
import { useMessageStore } from '@/store/message.strore';
import {
  Channel,
  deleteChannel,
  fetchChannel,
  fetchChannelPosts,
  publishChannelPost,
  subscribeChannel,
  unsubscribeChannel,
} from '@/api/channels';
import {
  cacheChannelPost,
  pruneChannelPosts,
  removeChannel,
  syncChannelRooms,
} from '@/api/websocket/channels';
import { socket } from '@/api/websocket/client';
import type { ImagePickerAsset } from 'expo-image-picker';

/**
 * Manage channel queries, subscriptions and broadcast publication.
 * @param id - Selected conversation identifier.
 * @returns Conversation data and actions consumed by its screen.
 */
export default function useChannelConversation(id: string) {
  const userId = useAuthStore((state) => state.account.id);
  const deletedMessages = useMessageStore((state) => state.deletedMessages);
  const clearedBefore = useMessageStore((state) => state.clearedBefore);
  const chatClearedBefore = useMessageStore(
    (state) => state.clearedChats[`channel:${id}`] || 0,
  );
  const queryClient = useQueryClient();
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now());

  const channel = useQuery<Channel | null>({
    queryKey: ['channel', id, userId],
    queryFn: () => fetchChannel(id),
    meta: { persist: false },
    refetchInterval: 15000,
  });

  const posts = useInfiniteQuery({
    queryKey: ['channel-posts', id, userId],
    queryFn: ({ pageParam }) => fetchChannelPosts(id, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor || undefined,
    enabled: Boolean(channel.data),
    meta: { persist: false },
    gcTime: 3600000,
    staleTime: 0,
    refetchInterval: 15000,
  });

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
      pruneChannelPosts();
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const toggle = useMutation({
    mutationFn: (unsubscribe: boolean) =>
      unsubscribe ? unsubscribeChannel(id) : subscribeChannel(id),
    onSuccess: () => {
      void syncChannelRooms(socket).catch(() => {});
      void queryClient.invalidateQueries({ queryKey: ['channels'] });
      void queryClient.invalidateQueries({ queryKey: ['channel', id] });
    },
    onError: () => setError('Subscription could not be updated.'),
  });

  const remove = useMutation({
    mutationFn: () => deleteChannel(id),
    onSuccess: () => {
      void syncChannelRooms(socket).catch(() => {});
      removeChannel(id);
      router.replace('/channels');
    },
    onError: () =>
      setError('Channel could not be deleted. Only its owner can delete it.'),
  });

  /**
   * Publish an owner broadcast, add the accepted post to cache and preserve the draft when publication fails.
   *
   * @param message - Broadcast text or optional image caption.
   * @param [image] - Optional selected public image.
   * @returns A promise that resolves after the operation completes.
   */
  const publish = async (message: string, image?: ImagePickerAsset) => {
    setError('');
    try {
      cacheChannelPost(
        await publishChannelPost(id, { id: randomUUID(), message }, image),
      );
    } catch (reason) {
      setError('Broadcast could not be published. Please try again.');
      throw reason;
    }
  };

  const messages =
    posts.data?.pages
      .flatMap((page) => page.items)
      .filter(
        (post, index, all) =>
          Date.parse(post.expiresAt) > now &&
          !deletedMessages[post.id] &&
          Date.parse(post.createdAt) >
            Math.max(clearedBefore, chatClearedBefore) &&
          all.findIndex((other) => other.id === post.id) === index,
      )
      .map((post) => ({
        ...post,
        sender: {
          ...post.sender,
          name: String(post.from) === String(userId) ? 'Me' : post.sender.name,
        },
      })) || [];

  const isUnavailable =
    channel.data === null || (channel.error as any)?.response?.status === 404;

  return {
    channel,
    posts,
    messages,
    error,
    setError,
    toggle,
    remove,
    publish,
    isUnavailable,
  };
}
