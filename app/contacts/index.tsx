import { ChatList } from '@/components/chat/chat-list.component';
import Search from '@/components/search.component';
import useContacts from '@/hooks/contacts/useContacts';
import useSearchUsers from '@/hooks/useSearchUsers';
import React, { useMemo } from 'react';

import { useMessageStore } from '@/store/message.strore';
import useAuthStore from '@/store/account.store';
import { mergeConversations } from '@/api/websocket/conversations';
import { StyleSheet, View } from 'react-native';
import AccountGate from '@/components/account-gate.component';
import PageHeader from '@/components/page-header.component';

/**
 * Gate the contact and private-conversation browser behind account access.
 *
 * @returns The corresponding screen or application layout.
 */
export default function ContactListPage() {
  return (
    <AccountGate>
      <ContactListContent />
    </AccountGate>
  );
}

/**
 * Combine saved contacts and recent private conversations, or show paginated user-search results.
 *
 * @returns The corresponding screen or application layout.
 */
function ContactListContent() {
  const { data: contacts } = useContacts();
  const chats = useMessageStore((state) => state.chats);
  const account = useAuthStore((state) => state.account);
  const conversations = useMemo(
    () => mergeConversations(contacts || [], chats, String(account?.id)),
    [contacts, chats, account?.id],
  );

  const {
    data: searchResults,
    setQuery,
    query,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
  } = useSearchUsers();

  const isSearching = query.trim().length > 0;

  return (
    <View style={styles.container}>
      <PageHeader
        title="Messages"
        subtitle="Your people, one conversation away."
      />
      <Search searchTerm={setQuery} />
      <View style={styles.content}>
        <ChatList
          chats={isSearching ? (isLoading ? [] : searchResults) : conversations}
          hasNextPage={isSearching && hasNextPage}
          isFetchingNextPage={isFetchingNextPage}
          fetchNextPage={fetchNextPage}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
    width: '100%',
    maxWidth: 960,
    alignSelf: 'center',
  },
  content: {
    flex: 1,
  },
});
