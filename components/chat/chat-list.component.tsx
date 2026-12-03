import React from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import ChatListItem from './chat-item-list.component';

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
  center: { flex: 1, justifyContent: 'center' },
  header: { fontSize: 22, fontWeight: 'bold', padding: 20, color: '#333' },
});
