import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import AccountGate from '@/components/account-gate.component';
import PageHeader from '@/components/page-header.component';
import useAuthStore from '@/store/account.store';
import Search from '@/components/search.component';
import ConversationAvatar from '@/components/conversation-avatar.component';
import ConversationEditor from '@/components/conversation-editor.component';
import { ChatList } from '@/components/chat/chat-list.component';
import ConversationRow from '@/components/chat/conversation-row.component';
import {
  Channel,
  fetchChannels,
  subscribeChannel,
  unsubscribeChannel,
} from '@/api/channels';
import { socket } from '@/api/websocket/client';
import { syncChannelRooms } from '@/api/websocket/channels';
import useConfirmation from '@/hooks/useConfirmation';

/**
 * Gate the channel browser behind account hydration and authentication.
 *
 * @returns The corresponding screen or application layout.
 */
export default function ChannelsPage() {
  return (
    <AccountGate>
      <ChannelsContent />
    </AccountGate>
  );
}

/**
 * Render a channel preview with a confirmed subscribe/unsubscribe action.
 *
 * @param props - Component properties.
 * @param props.channel - Channel profile and subscription state displayed by the row.
 * @param props.onError - Callback displaying a failed subscription action.
 * @returns The channel row and confirmation dialog.
 */
function ChannelRow({
  channel,
  onError,
}: {
  channel: Channel;
  onError: (text: string) => void;
}) {
  const confirmation = useConfirmation();
  const queryClient = useQueryClient();

  const toggle = useMutation({
    mutationFn: (unsubscribe: boolean) =>
      unsubscribe
        ? unsubscribeChannel(channel.id)
        : subscribeChannel(channel.id),
    onSuccess: () => {
      void syncChannelRooms(socket).catch(() => {});
      void queryClient.invalidateQueries({ queryKey: ['channels'] });
      void queryClient.invalidateQueries({ queryKey: ['channel', channel.id] });
    },
    onError: () =>
      onError('Subscription could not be updated. Please try again.'),
  });

  return (
    <>
      <ConversationRow
        href={{ pathname: '/channels/[id]', params: { id: channel.id } }}
        avatar={
          <ConversationAvatar
            kind="channels"
            id={channel.id}
            name={channel.name}
            logo={channel.logo}
          />
        }
        title={channel.name}
        subtitle={
          channel.description ||
          `${channel.subscriberCount} subscribers - by ${channel.ownerName}`
        }
        actionLabel={
          channel.isOwner
            ? 'Owner'
            : channel.subscribed
              ? 'Following'
              : 'Subscribe'
        }
        actionDisabled={channel.isOwner || toggle.isPending}
        onAction={() => {
          onError('');
          if (channel.subscribed)
            confirmation.ask({
              title: 'Unsubscribe?',
              message: `Stop receiving new broadcasts from ${channel.name}? You can subscribe again anytime.`,
              confirmLabel: 'Unsubscribe',
              destructive: false,
              onConfirm: () => toggle.mutateAsync(true),
            });
          else toggle.mutate(false);
        }}
      />
      {confirmation.modal}
    </>
  );
}

/**
 * Browse subscribed channels or paginated public search results and open channel creation.
 *
 * @returns The corresponding screen or application layout.
 */
function ChannelsContent() {
  const userId = useAuthStore((state) => state.account.id);
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const channels = useInfiniteQuery({
    queryKey: ['channels', userId, debounced],
    queryFn: ({ pageParam }) => fetchChannels(debounced, pageParam),
    initialPageParam: null as string | string[] | null,
    getNextPageParam: (page) => page.nextCursor || undefined,
    meta: { persist: false },
    refetchInterval: 15000,
  });

  const rows = channels.data?.pages.flatMap((page) => page.items) || [];

  return (
    <View style={styles.page}>
      <PageHeader
        title="Channels"
        subtitle="Public broadcasts. Follow what interests you."
        createLabel="Create a channel"
        onCreate={() => {
          setError('');
          setCreating(true);
        }}
      />
      <Search searchTerm={setSearch} placeholder="Search public channels..." />
      <Text style={styles.section}>
        {debounced ? 'Search results' : 'Your subscriptions'}
      </Text>
      {channels.isPending ? (
        <ActivityIndicator style={{ padding: 16 }} color="#2563eb" />
      ) : null}
      {channels.isError ? (
        <Text style={styles.error}>
          Channels could not be loaded. Please try again.
        </Text>
      ) : null}
      {error && !creating ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      <ChatList
        chats={rows}
        hasNextPage={channels.hasNextPage}
        isFetchingNextPage={channels.isFetchingNextPage}
        fetchNextPage={channels.fetchNextPage}
        renderChat={(channel) => (
          <ChannelRow channel={channel} onError={setError} />
        )}
        emptyTitle={
          debounced ? 'No matching channels' : 'Find your next broadcast'
        }
        emptyText={
          debounced
            ? 'Try a different channel name.'
            : 'Search for a channel to follow, or tap + to create your own.'
        }
      />
      {creating ? (
        <ConversationEditor
          kind="channels"
          close={() => setCreating(false)}
          onSaved={(channel) => {
            void syncChannelRooms(socket).catch(() => {});
            router.push({
              pathname: '/channels/[id]',
              params: { id: channel.id },
            });
          }}
        />
      ) : null}
    </View>
  );
}
const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: '#ffffff',
    width: '100%',
    maxWidth: 960,
    alignSelf: 'center',
  },
  section: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8492a6',
    paddingHorizontal: 24,
    paddingVertical: 10,
  },
  error: {
    color: '#b91c1c',
    fontSize: 13,
    paddingHorizontal: 8,
    paddingVertical: 10,
  },
});
