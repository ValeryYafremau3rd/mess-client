import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import AccountGate from '@/components/account-gate.component';
import PageHeader from '@/components/page-header.component';
import useAuthStore from '@/store/account.store';
import Search from '@/components/search.component';
import ConversationAvatar from '@/components/conversation-avatar.component';
import ConversationEditor from '@/components/conversation-editor.component';
import { ChatList } from '@/components/chat/chat-list.component';
import ConversationRow from '@/components/chat/conversation-row.component';
import { fetchGroups } from '@/api/groups';

/**
 * Gate the private-group browser behind account access.
 *
 * @returns The corresponding screen or application layout.
 */
export default function GroupsPage() {
  return (
    <AccountGate>
      <GroupsContent />
    </AccountGate>
  );
}
/**
 * Load the current account groups and open group creation.
 *
 * @returns The corresponding screen or application layout.
 */
function GroupsContent() {
  const userId = useAuthStore((state) => state.account.id);
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);

  const groups = useQuery({
    queryKey: ['groups', userId],
    queryFn: fetchGroups,
    meta: { persist: false },
    refetchInterval: 15000,
  });

  const rows = (groups.data?.items || []).filter((group) =>
    group.name.toLowerCase().includes(search.trim().toLowerCase()),
  );

  return (
    <View style={styles.page}>
      <PageHeader
        title="Groups"
        subtitle="Private conversations. Every member can invite people."
        createLabel="Create a group"
        onCreate={() => setCreating(true)}
      />
      <Search searchTerm={setSearch} placeholder="Search your groups..." />
      {groups.isPending ? <ActivityIndicator color="#2563eb" /> : null}
      {groups.isError ? (
        <Text style={styles.error}>Groups could not be loaded.</Text>
      ) : null}
      <ChatList
        chats={rows}
        emptyTitle="Your private groups"
        emptyText="Create a group with +, or ask a member to add you."
        renderChat={(group) => (
          <ConversationRow
            href={{ pathname: '/groups/[id]', params: { id: group.id } }}
            avatar={
              <ConversationAvatar
                kind="groups"
                id={group.id}
                name={group.name}
                logo={group.logo}
              />
            }
            title={group.name}
            subtitle={group.description || 'Encrypted group conversation'}
            actionLabel={group.isOwner ? 'Owner' : undefined}
          />
        )}
      />
      {creating ? (
        <ConversationEditor
          kind="groups"
          close={() => setCreating(false)}
          onSaved={(group) =>
            router.push({ pathname: '/groups/[id]', params: { id: group.id } })
          }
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
  error: { color: '#b91c1c', padding: 12 },
});
