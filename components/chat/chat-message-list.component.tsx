import React from 'react';
import { FlatList, StyleSheet } from 'react-native';
import ChatMessageBubble from './chat-message-bubble.components';
import { messageTime } from '@/api/websocket/message-retention';

export default function ChatMessageList({
  messages,
  hasNextPage,
  isFetchingNextPage,
  fetchNextPage,
}: {
  messages: Parameters<typeof ChatMessageBubble>[0]['message'][];
  hasNextPage?: boolean;
  isFetchingNextPage?: boolean;
  fetchNextPage: () => unknown;
}) {
  return (
    <FlatList
      data={[...messages].sort((a, b) => messageTime(b) - messageTime(a))}
      keyExtractor={(message) => String(message.id)}
      renderItem={({ item }) => <ChatMessageBubble message={item} />}
      contentContainerStyle={styles.listContent}
      inverted
      onEndReached={() => {
        if (hasNextPage && !isFetchingNextPage) {
          fetchNextPage();
        }
      }}
      onEndReachedThreshold={0.2}
    />
  );
}
const styles = StyleSheet.create({
  listContent: { padding: 10 },
});
