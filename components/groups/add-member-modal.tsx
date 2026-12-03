import { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useMutation } from '@tanstack/react-query';
import Search from '@/components/search.component';
import Avatar from '@/components/avatar.component';
import { ChatList } from '@/components/chat/chat-list.component';
import ConversationRow from '@/components/chat/conversation-row.component';
import useSearchUsers from '@/hooks/useSearchUsers';
import useContacts from '@/hooks/contacts/useContacts';
import { addGroupMember, Group } from '@/api/groups';
import useConfirmation from '@/hooks/useConfirmation';

/**
 * Search contacts or active users and confirm an invitation to the selected private group.
 *
 * @param props - Component properties.
 * @param props.group - Current private-group profile and active member snapshot.
 * @param props.close - Callback closing the editor or modal.
 * @param props.onAdded - Callback refreshing the group after a successful invitation.
 * @returns The member-search modal and its confirmation dialog.
 */
export default function AddMemberModal({
  group,
  close,
  onAdded,
}: {
  group: Group;
  close: () => void;
  onAdded: () => void;
}) {
  const confirmation = useConfirmation();
  const search = useSearchUsers();
  const contacts = useContacts();
  const searching = search.query.trim().length > 0;
  const results = searching ? search : contacts;
  const [error, setError] = useState('');

  const add = useMutation({
    mutationFn: (userId: string) => addGroupMember(group.id, userId),
    onSuccess: () => {
      onAdded();
      close();
    },
    onError: () =>
      setError(
        'Person could not be added. They may have expired, or the group may have 20 members.',
      ),
  });

  return (
    <Modal
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!add.isPending) close();
      }}
    >
      <View style={styles.overlay}>
        <View style={styles.dialog}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Add person</Text>
              <Text style={styles.hint}>
                Search by name to add someone to {group.name}.
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close search"
              disabled={add.isPending}
              onPress={close}
              style={{ padding: 10 }}
            >
              <Text style={styles.close}>Close</Text>
            </Pressable>
          </View>
          <Search
            searchTerm={search.setQuery}
            placeholder="Search people by name..."
          />
          <Text
            style={{
              color: '#7b8ba3',
              paddingHorizontal: 24,
              paddingBottom: 8,
            }}
          >
            {searching ? 'Search results' : 'Your contacts'}
          </Text>
          {results.isLoading ? <ActivityIndicator color="#2563eb" /> : null}
          {error || results.isError ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {error || 'People could not be loaded.'}
            </Text>
          ) : null}
          <ChatList
            chats={results.isLoading ? [] : results.data}
            hasNextPage={searching && search.hasNextPage}
            isFetchingNextPage={searching && search.isFetchingNextPage}
            fetchNextPage={search.fetchNextPage}
            emptyTitle={searching ? 'No matching people' : 'No contacts yet'}
            emptyText={
              searching
                ? 'Try another name.'
                : 'Search by name to add someone to this group.'
            }
            renderChat={(user) => {
              const member = group.members.some(
                (person) => person.id === String(user.id),
              );
              /**
               * Ask for confirmation before adding the selected search result to the group.
               *
               * @returns No value; updates the associated state or resources.
               */
              const invite = () =>
                confirmation.ask({
                  title: 'Add person?',
                  message: `Add ${user.name} to ${group.name}? They can receive future group messages and invite other people.`,
                  confirmLabel: 'Add person',
                  destructive: false,
                  onConfirm: () => {
                    setError('');
                    return add.mutateAsync(String(user.id));
                  },
                });
              return (
                <ConversationRow
                  avatar={
                    <Avatar
                      userId={user.id}
                      name={user.name}
                      avatar={user.avatar}
                    />
                  }
                  title={user.name}
                  subtitle={
                    member ? 'Already in this group' : 'Add to this group'
                  }
                  onPress={member || add.isPending ? undefined : invite}
                  actionLabel={member ? 'Member' : 'Add'}
                  actionDisabled={member || add.isPending}
                  onAction={invite}
                />
              );
            }}
          />
          {confirmation.modal}
        </View>
      </View>
    </Modal>
  );
}
const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.35)',
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialog: {
    width: '100%',
    maxWidth: 560,
    height: '80%',
    backgroundColor: '#ffffff',
    borderRadius: 22,
    overflow: 'hidden',
  },
  header: { flexDirection: 'row', alignItems: 'center', padding: 22, gap: 12 },
  title: { fontSize: 22, fontWeight: '700', color: '#172b4d' },
  hint: { color: '#7b8ba3', fontSize: 13, marginTop: 6 },
  close: { color: '#2563eb', fontWeight: '600' },
  error: { color: '#b91c1c', padding: 12 },
});
