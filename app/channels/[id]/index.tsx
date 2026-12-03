import ChatActionsMenu from '@/components/chat/chat-actions-menu.component';
import useChannelConversation from '@/hooks/channels/useChannelConversation';
import ConversationScreen from '@/components/conversation-screen.component';
import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AccountGate from '@/components/account-gate.component';
import ConversationAvatar from '@/components/conversation-avatar.component';
import ConversationEditor from '@/components/conversation-editor.component';
import ChatMessageList from '@/components/chat/chat-message-list.component';
import InputMessage from '@/components/input-message.component';
import useConfirmation from '@/hooks/useConfirmation';

/**
 * Gate the selected public channel screen behind an active local account.
 *
 * @returns The corresponding screen or application layout.
 */
export default function ChannelPage() {
  return (
    <AccountGate>
      <ChannelContent />
    </AccountGate>
  );
}

/**
 * Display channel details and unexpired broadcasts with subscription, owner publication and management controls.
 *
 * @returns The corresponding screen or application layout.
 */
function ChannelContent() {
  const confirmation = useConfirmation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [editing, setEditing] = useState(false);
  const {
    channel,
    posts,
    messages,
    error,
    setError,
    toggle,
    remove,
    publish,
    isUnavailable,
  } = useChannelConversation(id);

  if (isUnavailable) return <Redirect href="/channels" />;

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
        <ChatActionsMenu
          chatId={`channel:${id}`}
          title={channel.data?.name || 'Channel'}
        >
          {(close) => (
            <>
              {channel.data?.isOwner ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Edit channel"
                  onPress={() => {
                    close();
                    setEditing(true);
                  }}
                  style={{ padding: 8 }}
                >
                  <Text style={{ color: '#172b4d', fontWeight: '600' }}>
                    Edit channel
                  </Text>
                </Pressable>
              ) : null}
              {channel.data?.isOwner ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Delete channel"
                  disabled={remove.isPending}
                  onPress={() => {
                    close();
                    confirmation.ask({
                      title: 'Delete channel?',
                      message: `Delete ${channel.data?.name} for all subscribers? This cannot be undone.`,
                      confirmLabel: 'Delete channel',
                      onConfirm: () => remove.mutateAsync(),
                    });
                  }}
                  style={{ padding: 8 }}
                >
                  <Text style={{ color: '#b91c1c', fontWeight: '600' }}>
                    Delete channel
                  </Text>
                </Pressable>
              ) : channel.data ? (
                <Pressable
                  accessibilityRole="button"
                  disabled={toggle.isPending}
                  onPress={() => {
                    close();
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
                  <Text
                    style={{
                      color: '#2563eb',
                      fontSize: 13,
                      fontWeight: '600',
                    }}
                  >
                    {channel.data.subscribed ? 'Unsubscribe' : 'Subscribe'}
                  </Text>
                </Pressable>
              ) : null}
            </>
          )}
        </ChatActionsMenu>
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
