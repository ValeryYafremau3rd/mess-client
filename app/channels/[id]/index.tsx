import ConversationScreen from '@/components/conversation-screen.component';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import AccountGate from '@/components/account-gate.component';
import useAuthStore from '@/store/account.store';
import ConversationAvatar from '@/components/conversation-avatar.component';
import ConversationEditor from '@/components/conversation-editor.component';
import ChatMessageList from '@/components/chat/chat-message-list.component';
import InputMessage from '@/components/input-message.component';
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
import useConfirmation from '@/hooks/useConfirmation';

export default function ChannelPage() {
  return (
    <AccountGate>
      <ChannelContent />
    </AccountGate>
  );
}

function ChannelContent() {
  const confirmation = useConfirmation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const userId = useAuthStore((state) => state.account.id);
  const queryClient = useQueryClient();
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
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
          all.findIndex((other) => other.id === post.id) === index,
      )
      .map((post) => ({
        ...post,
        sender: {
          ...post.sender,
          name: String(post.from) === String(userId) ? 'Me' : post.sender.name,
        },
      })) || [];

  if (channel.data === null || (channel.error as any)?.response?.status === 404)
    return <Redirect href="/channels" />;
  return (
    <ConversationScreen>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to channels"
          onPress={() => router.navigate('/channels')}
          style={{ padding: 4 }}
        >
          <Ionicons name="chevron-back" size={24} color="#2563eb" />
        </Pressable>
        <ConversationAvatar
          kind="channels"
          id={id}
          name={channel.data?.name}
          logo={channel.data?.logo || null}
          size={40}
        />
        <View style={{ flex: 1 }}>
          <Text style={styles.name} numberOfLines={1}>
            {channel.data?.name || 'Channel'}
          </Text>
          <Text style={styles.caption}>
            Public channel · {channel.data?.subscriberCount || 0} subscribers
          </Text>
        </View>
        {channel.data?.isOwner ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Edit channel"
            onPress={() => setEditing(true)}
            style={{ padding: 8 }}
          >
            <Ionicons name="create-outline" size={23} color="#2563eb" />
          </Pressable>
        ) : null}
        {channel.data?.isOwner ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Delete channel"
            disabled={remove.isPending}
            onPress={() =>
              confirmation.ask({
                title: 'Delete channel?',
                message: `Delete ${channel.data?.name} for all subscribers? This cannot be undone.`,
                confirmLabel: 'Delete channel',
                onConfirm: () => remove.mutateAsync(),
              })
            }
            style={{ padding: 8 }}
          >
            <Ionicons name="trash-outline" size={21} color="#b91c1c" />
          </Pressable>
        ) : channel.data ? (
          <Pressable
            accessibilityRole="button"
            disabled={toggle.isPending}
            onPress={() => {
              setError('');
              if (channel.data?.subscribed)
                confirmation.ask({
                  title: 'Unsubscribe?',
                  message: `Stop receiving new broadcasts from ${channel.data.name}? You can subscribe again anytime.`,
                  confirmLabel: 'Unsubscribe',
                  destructive: false,
                  onConfirm: () => toggle.mutateAsync(true),
                });
              else toggle.mutate(false);
            }}
            style={styles.follow}
          >
            <Text style={{ color: '#2563eb', fontSize: 13, fontWeight: '600' }}>
              {channel.data.subscribed ? 'Unsubscribe' : 'Subscribe'}
            </Text>
          </Pressable>
        ) : null}
      </View>
      <Text style={styles.notice}>
        Public broadcasts · posts disappear after 1 hour
      </Text>
      {channel.data?.description ? (
        <Text style={styles.description}>{channel.data.description}</Text>
      ) : null}
      {channel.isPending || (posts.isPending && channel.data) ? (
        <ActivityIndicator color="#2563eb" style={{ padding: 16 }} />
      ) : null}
      {channel.isError || posts.isError ? (
        <Text style={styles.error}>
          Channel could not be loaded. Please try again.
        </Text>
      ) : null}
      {!messages.length && !posts.isPending ? (
        <Text style={styles.empty}>No broadcasts in the last hour.</Text>
      ) : null}
      <ChatMessageList
        messages={messages}
        hasNextPage={posts.hasNextPage}
        isFetchingNextPage={posts.isFetchingNextPage}
        fetchNextPage={posts.fetchNextPage}
      />
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      {channel.data?.isOwner ? (
        <InputMessage
          sendMessage={publish}
          imageHint="Public image - expires in 1 hour"
          placeholder="Write a public broadcast..."
        />
      ) : (
        <Text style={styles.footer}>
          {channel.data?.subscribed
            ? 'You are subscribed. Only the owner can publish.'
            : 'Subscribe to receive new broadcasts.'}
        </Text>
      )}
      {editing && channel.data?.isOwner ? (
        <ConversationEditor
          kind="channels"
          initial={channel.data}
          close={() => setEditing(false)}
        />
      ) : null}
      {confirmation.modal}
    </ConversationScreen>
  );
}
const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 18,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e8edf4',
  },
  name: { fontSize: 17, fontWeight: '600', color: '#172b4d' },
  caption: { fontSize: 12, color: '#8492a6', marginTop: 4 },
  follow: { backgroundColor: '#edf3ff', padding: 10, borderRadius: 12 },
  notice: { textAlign: 'center', fontSize: 12, color: '#7b8ba3', padding: 12 },
  description: {
    fontSize: 13,
    color: '#64748b',
    paddingHorizontal: 24,
    paddingBottom: 12,
  },
  error: { color: '#b91c1c', fontSize: 13, padding: 12 },
  empty: { color: '#8492a6', textAlign: 'center', padding: 24 },
  footer: {
    backgroundColor: '#ffffff',
    padding: 18,
    color: '#7b8ba3',
    fontSize: 13,
    textAlign: 'center',
  },
});
