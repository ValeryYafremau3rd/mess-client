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
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import AccountGate from '@/components/account-gate.component';
import useAuthStore from '@/store/account.store';
import { useMessageStore } from '@/store/message.strore';
import ConversationAvatar from '@/components/conversation-avatar.component';
import ConversationEditor from '@/components/conversation-editor.component';
import GroupMembers from '@/components/groups/group-members.component';
import ChatMessageList from '@/components/chat/chat-message-list.component';
import InputMessage from '@/components/input-message.component';
import AddMemberModal from '@/components/groups/add-member-modal';
import {
  deleteGroup,
  fetchGroup,
  leaveGroup,
  retrieveGroupMessages,
  sendGroupMessage,
} from '@/api/groups';
import { socket } from '@/api/websocket/client';
import { messageTime, MESSAGE_TTL_MS } from '@/api/websocket/message-retention';
import type { ImagePickerAsset } from 'expo-image-picker';
import useConfirmation from '@/hooks/useConfirmation';

const EMPTY: any[] = [];
export default function GroupPage() {
  return (
    <AccountGate>
      <GroupContent />
    </AccountGate>
  );
}
function GroupContent() {
  const confirmation = useConfirmation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const userId = useAuthStore((state) => state.account.id);
  const stored = useMessageStore(
    (state) => state.chats[`group:${id}`] || EMPTY,
  );
  const queryClient = useQueryClient();
  const [inviting, setInviting] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now());
  const group = useQuery({
    queryKey: ['group', id, userId],
    queryFn: () => fetchGroup(id),
    meta: { persist: false },
    refetchInterval: 15000,
  });
  useEffect(() => {
    let active = true,
      loading = false;
    const retrieve = async () => {
      if (loading || !socket?.connected) return;
      loading = true;
      try {
        await retrieveGroupMessages(id);
      } catch {
        if (active)
          setError('Group messages could not be loaded. Please try again.');
      } finally {
        loading = false;
      }
    };
    void retrieve();
    const timer = setInterval(() => {
      setNow(Date.now());
      void retrieve();
    }, 15000);
    const expiryTimer = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      active = false;
      clearInterval(timer);
      clearInterval(expiryTimer);
    };
  }, [id, userId]);
  const remove = useMutation({
    mutationFn: () => deleteGroup(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['groups'] });
      router.replace('/groups');
    },
    onError: () =>
      setError('Group could not be deleted. Only the owner can delete it.'),
  });
  const leave = useMutation({
    mutationFn: () => leaveGroup(id),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ['group', id] });
      void queryClient.invalidateQueries({ queryKey: ['groups'] });
      router.replace('/groups');
    },
    onError: () => setError('Group could not be left. Please try again.'),
  });
  const send = async (text: string, image?: ImagePickerAsset) => {
    setError('');
    try {
      await sendGroupMessage(id, text, image);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : 'Message could not be sent. Please try again.',
      );
      throw reason;
    }
  };
  const status = (group.error as any)?.response?.status;
  if (status === 403 || status === 404) return <Redirect href="/groups" />;
  const messages = stored
    .filter(
      (message) =>
        messageTime(message) > now - MESSAGE_TTL_MS &&
        (!message.expiresAt || Date.parse(message.expiresAt) > now),
    )
    .map((message) => ({
      ...message,
      sender: {
        ...message.sender,
        name:
          String(message.from) === String(userId) ? 'Me' : message.sender?.name,
      },
    }));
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
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add person"
          disabled={!group.data || group.data.members.length >= 20}
          onPress={() => setInviting(true)}
          style={{ padding: 8 }}
        >
          <Ionicons name="person-add-outline" size={23} color="#2563eb" />
        </Pressable>
        {group.data?.isOwner ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Edit group"
            onPress={() => setEditing(true)}
            style={{ padding: 8 }}
          >
            <Ionicons name="create-outline" size={23} color="#2563eb" />
          </Pressable>
        ) : group.data ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Leave group"
            disabled={leave.isPending}
            onPress={() =>
              confirmation.ask({
                title: 'Leave group?',
                message: `Leave ${group.data?.name}? A member will need to add you again to rejoin.`,
                confirmLabel: 'Leave group',
                destructive: false,
                onConfirm: () => leave.mutateAsync(),
              })
            }
            style={{ padding: 8 }}
          >
            <Ionicons name="log-out-outline" size={23} color="#64748b" />
          </Pressable>
        ) : null}
        {group.data?.isOwner ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Delete group"
            disabled={remove.isPending}
            onPress={() =>
              confirmation.ask({
                title: 'Delete group?',
                message: `Delete ${group.data?.name} for all members? This cannot be undone.`,
                confirmLabel: 'Delete group',
                onConfirm: () => remove.mutateAsync(),
              })
            }
            style={{ padding: 8 }}
          >
            <Ionicons name="trash-outline" size={21} color="#b91c1c" />
          </Pressable>
        ) : null}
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
          onAdded={() => {
            void queryClient.invalidateQueries({ queryKey: ['group', id] });
            void queryClient.invalidateQueries({ queryKey: ['groups'] });
          }}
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
