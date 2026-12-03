import React, { useMemo } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import ChatMessageBubble from './chat-message-bubble.components';
import { useMessageStore } from '@/store/message.strore';
import { deleteChatMessage } from '@/api/websocket/deletion';
import useConfirmation from '@/hooks/useConfirmation';
import { messageTime } from '@/api/websocket/message-retention';
import {
  type ChatMessage,
  messageDate,
  messageDayLabel,
} from './message-presentation';

/**
 * Render messages newest first in an inverted list and request history only when another page is available.
 *
 * @param props - Component properties.
 * @param props.messages - Messages to display in history.
 * @param props.hasNextPage - Whether another page of results is available.
 * @param props.isFetchingNextPage - Whether a pagination request is already running.
 * @param props.fetchNextPage - Callback requesting the next history or result page.
 * @returns The scrollable message history.
 */
export default function ChatMessageList({
  messages,
  hasNextPage,
  isFetchingNextPage,
  fetchNextPage,
}: {
  messages: ChatMessage[];
  hasNextPage?: boolean;
  isFetchingNextPage?: boolean;
  fetchNextPage: () => unknown;
}) {
  const deletedMessages = useMessageStore((state) => state.deletedMessages);
  const clearedBefore = useMessageStore((state) => state.clearedBefore);
  const confirmation = useConfirmation();
  const sortedMessages = useMemo(
    () =>
      messages
        .filter(
          (message) =>
            !deletedMessages[message.id] &&
            (!clearedBefore || messageTime(message) > clearedBefore),
        )
        .sort((a, b) => messageTime(b) - messageTime(a)),
    [messages, deletedMessages, clearedBefore],
  );
  const canLoadHistory = Boolean(hasNextPage && !isFetchingNextPage);

  if (!sortedMessages.length && !isFetchingNextPage && !hasNextPage) {
    return (
      <>
        <View style={styles.empty}>
          <Ionicons name="chatbubbles-outline" size={38} color="#9aafd0" />
          <Text style={styles.emptyTitle}>Start the conversation</Text>
          <Text style={styles.emptyText}>Say hello or share a photo.</Text>
        </View>
        {confirmation.modal}
      </>
    );
  }

  return (
    <>
      <FlatList
        style={styles.list}
        data={sortedMessages}
        keyExtractor={(message) => String(message.id)}
        renderItem={({ item, index }) => {
          const date = messageDate(item);
          const olderMessage = sortedMessages[index + 1];
          const olderDate = olderMessage && messageDate(olderMessage);
          const startsNewDay =
            date && date.toDateString() !== olderDate?.toDateString();

          return (
            <View>
              {startsNewDay ? (
                <View style={styles.daySeparator}>
                  <Text style={styles.dayLabel}>{messageDayLabel(date)}</Text>
                </View>
              ) : null}
              <ChatMessageBubble
                message={item}
                onDelete={() =>
                  confirmation.ask({
                    title: 'Delete message?',
                    message:
                      'Remove this message? Select the checkbox to also remove it for recipients.',
                    confirmLabel: 'Delete',
                    checkboxLabel: 'Also delete for recipient(s)',
                    onConfirm: (checked) => deleteChatMessage(item, !!checked),
                  })
                }
              />
            </View>
          );
        }}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListFooterComponent={
          isFetchingNextPage ? (
            <ActivityIndicator
              style={styles.loader}
              color="#2563eb"
              accessibilityLabel="Loading earlier messages"
            />
          ) : null
        }
        inverted
        onEndReached={() => {
          if (canLoadHistory) {
            fetchNextPage();
          }
        }}
        onEndReachedThreshold={0.2}
      />
      {confirmation.modal}
    </>
  );
}

const styles = StyleSheet.create({
  list: { flex: 1 },
  listContent: { paddingHorizontal: 16, paddingVertical: 12 },
  loader: { padding: 16 },
  daySeparator: { alignItems: 'center', marginVertical: 14 },
  dayLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: '#64748b',
    backgroundColor: '#e8edf4',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  emptyTitle: {
    color: '#172b4d',
    fontSize: 18,
    fontWeight: '600',
    marginTop: 16,
  },
  emptyText: {
    color: '#64748b',
    fontSize: 14,
    marginTop: 8,
    textAlign: 'center',
  },
});
