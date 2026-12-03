import ChatActionsMenu from '@/components/chat/chat-actions-menu.component';
import useGroupConversation from '@/hooks/groups/useGroupConversation';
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
import GroupMembers from '@/components/groups/group-members.component';
import ChatMessageList from '@/components/chat/chat-message-list.component';
import InputMessage from '@/components/input-message.component';
import AddMemberModal from '@/components/groups/add-member-modal';
import useConfirmation from '@/hooks/useConfirmation';

/**
 * Gate the selected private-group conversation behind account access.
 *
 * @returns The corresponding screen or application layout.
 */
export default function GroupPage() {
  return (
    <AccountGate>
      <GroupContent />
    </AccountGate>
  );
}
/**
 * Replay private-group history, display current members and manage encrypted sends, invitations and group lifecycle actions.
 *
 * @returns The corresponding screen or application layout.
 */
function GroupContent() {
  const confirmation = useConfirmation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [inviting, setInviting] = useState(false);
  const [editing, setEditing] = useState(false);
  const {
    group,
    messages,
    error,
    remove,
    leave,
    send,
    refreshMembers,
    isUnavailable,
  } = useGroupConversation(id);

  if (isUnavailable) return <Redirect href="/groups" />;

  return (
    <ConversationScreen>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to groups"
          onPress={() => router.navigate('/groups')}
          style={{ padding: 4 }}
        >
          <Ionicons name="chevron-back" size={24} color="#2563eb" />
        </Pressable>
        <ConversationAvatar
          kind="groups"
          id={id}
          name={group.data?.name}
          logo={group.data?.logo || null}
          size={40}
        />
        <View style={{ flex: 1 }}>
          <Text style={styles.name} numberOfLines={1}>
            {group.data?.name || 'Group'}
          </Text>
          <Text style={styles.caption}>
            {group.data?.members.length || 0} members
          </Text>
        </View>
        <ChatActionsMenu
          chatId={`group:${id}`}
          title={group.data?.name || 'Group'}
        >
          {(close) => (
            <>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add person"
                disabled={!group.data || group.data.members.length >= 20}
                onPress={() => {
                  close();
                  setInviting(true);
                }}
                style={{ padding: 8 }}
              >
                <Text style={{ color: '#172b4d', fontWeight: '600' }}>
                  Add person
                </Text>
              </Pressable>
              {group.data?.isOwner ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Edit group"
                  onPress={() => {
                    close();
                    setEditing(true);
                  }}
                  style={{ padding: 8 }}
                >
                  <Text style={{ color: '#172b4d', fontWeight: '600' }}>
                    Edit group
                  </Text>
                </Pressable>
              ) : group.data ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Leave group"
                  disabled={leave.isPending}
                  onPress={() => {
                    close();
                    confirmation.ask({
                      title: 'Leave group?',
                      message: `Leave ${group.data?.name}? A member will need to add you again to rejoin.`,
                      confirmLabel: 'Leave group',
                      destructive: false,
                      onConfirm: () => leave.mutateAsync(),
                    });
                  }}
                  style={{ padding: 8 }}
                >
                  <Text style={{ color: '#172b4d', fontWeight: '600' }}>
                    Leave group
                  </Text>
                </Pressable>
              ) : null}
              {group.data?.isOwner ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Delete group"
                  disabled={remove.isPending}
                  onPress={() => {
                    close();
                    confirmation.ask({
                      title: 'Delete group?',
                      message: `Delete ${group.data?.name} for all members? This cannot be undone.`,
                      confirmLabel: 'Delete group',
                      onConfirm: () => remove.mutateAsync(),
                    });
                  }}
                  style={{ padding: 8 }}
                >
                  <Text style={{ color: '#b91c1c', fontWeight: '600' }}>
                    Delete group
                  </Text>
                </Pressable>
              ) : null}
            </>
          )}
        </ChatActionsMenu>
      </View>
      <Text style={styles.notice}>
        End-to-end encrypted - messages disappear after 1 hour
      </Text>
      {group.data?.description ? (
        <Text style={styles.description}>{group.data.description}</Text>
      ) : null}
      {group.data ? (
        <Text style={styles.description} numberOfLines={2}>
          {group.data.members.map((member) => member.name).join(', ')}
        </Text>
      ) : null}
      {group.isPending ? <ActivityIndicator color="#2563eb" /> : null}
      {error || group.isError ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error || 'Group could not be loaded.'}
        </Text>
      ) : null}
      {!messages.length ? (
        <Text style={styles.empty}>No messages in the last hour.</Text>
      ) : null}
      <ChatMessageList
        messages={messages}
        hasNextPage={false}
        isFetchingNextPage={false}
        fetchNextPage={() => {}}
      />
      {group.data ? (
        <InputMessage sendMessage={send} placeholder="Message the group..." />
      ) : null}
      {editing && group.data?.isOwner ? (
        <ConversationEditor
          kind="groups"
          initial={group.data}
          close={() => setEditing(false)}
        >
          <GroupMembers group={group.data} />
        </ConversationEditor>
      ) : null}
      {inviting && group.data ? (
        <AddMemberModal
          group={group.data}
          close={() => setInviting(false)}
          onAdded={refreshMembers}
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
  notice: { textAlign: 'center', fontSize: 12, color: '#7b8ba3', padding: 12 },
  description: {
    fontSize: 13,
    color: '#64748b',
    paddingHorizontal: 24,
    paddingBottom: 12,
  },
  error: { color: '#b91c1c', fontSize: 13, padding: 12 },
  empty: { color: '#8492a6', textAlign: 'center', padding: 24 },
});
