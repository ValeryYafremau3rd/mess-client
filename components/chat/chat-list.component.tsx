import React from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import ChatListItem from './chat-item-list.component';

/**
 * Render conversation rows with configurable empty state and guarded pagination.
 *
 * @param props - Component properties.
 * @param props.chats - Conversation rows to display.
 * @param props.hasNextPage - Whether another page of results is available.
 * @param props.isFetchingNextPage - Whether a pagination request is already running.
 * @param props.fetchNextPage - Callback requesting the next history or result page.
 * @param props.renderChat - Optional renderer overriding the default contact row.
 * @param [props.emptyTitle='Start a conversation'] - Title shown when there are no conversations.
 * @param [props.emptyText='Search for someone to add to your contacts.'] - Supporting text for the empty list.
 * @returns The conversation list and its empty-state content.
 */
export function ChatList({
  chats,
  hasNextPage,
  isFetchingNextPage,
  fetchNextPage,
  renderChat,
  emptyTitle = 'Start a conversation',
  emptyText = 'Search for someone to add to your contacts.',
}: {
  chats?: any[];
  hasNextPage?: boolean;
  isFetchingNextPage?: boolean;
  fetchNextPage?: () => unknown;
  renderChat?: (item: any) => React.ReactElement;
  emptyTitle?: string;
  emptyText?: string;
}) {
  return (
    <View style={styles.container}>
      <FlatList
        data={chats || []}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="chatbubbles-outline" size={42} color="#9aafd0" />
            <Text style={styles.emptyTitle}>{emptyTitle}</Text>
            <Text style={styles.emptyText}>{emptyText}</Text>
          </View>
        }
        keyExtractor={(item) => `contact-${item.id}`}
        renderItem={({ item }) =>
          renderChat ? renderChat(item) : <ChatListItem item={item} />
        }
        onEndReached={() => {
          if (hasNextPage && !isFetchingNextPage) {
            fetchNextPage?.();
          }
        }}
        onEndReachedThreshold={0.2}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  empty: { alignItems: 'center', paddingHorizontal: 24, paddingVertical: 64 },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#172b4d',
    marginTop: 16,
  },
  emptyText: {
    fontSize: 14,
    color: '#8492a6',
    marginTop: 8,
    textAlign: 'center',
  },
});
