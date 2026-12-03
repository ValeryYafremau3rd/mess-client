import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import ChatImage from './chat-image.component';
import useAuthStore from '@/store/account.store';
import { type ChatMessage, messageDate } from './message-presentation';

/**
 * Render selectable message text, an optional image and its local creation time.
 *
 * @param props - Component properties.
 * @param props.message - Message with sender identity, optional text and attachment metadata.
 * @returns The message bubble with sender label and optional attachment.
 */
export default function ChatMessageBubble({
  message,
  onDelete,
}: {
  message: ChatMessage;
  onDelete?: () => void;
}) {
  const accountId = useAuthStore((state) => state.account.id);
  const isOutgoing =
    accountId !== undefined && String(message.from) === String(accountId);
  const createdAt = messageDate(message);
  const timeLabel = createdAt?.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <View
      style={[styles.bubble, isOutgoing ? styles.myBubble : styles.theirBubble]}
    >
      <View>
        {!isOutgoing && message.groupId && (
          <Text style={styles.userName}>{message.sender.name || 'Member'}</Text>
        )}
        {message.image ? (
          <ChatImage
            image={message.image}
            messageId={message.id}
            from={String(message.from)}
            to={
              message.groupId ? `group:${message.groupId}` : String(message.to)
            }
          />
        ) : null}
        {message.message ? (
          <Text
            selectable
            style={[
              styles.messageText,
              isOutgoing ? styles.myText : styles.theirText,
            ]}
          >
            {message.message}
          </Text>
        ) : null}
        <View style={styles.footer}>
          {timeLabel ? (
            <Text
              accessibilityLabel={`Sent ${createdAt?.toLocaleString()}`}
              style={[styles.time, isOutgoing && styles.outgoingTime]}
            >
              {timeLabel}
            </Text>
          ) : null}
          {onDelete && (
            <Pressable
              onPress={onDelete}
              accessibilityRole="button"
              accessibilityLabel="Delete message"
              hitSlop={8}
              style={styles.deleteButton}
            >
              <Ionicons
                name="trash-outline"
                size={16}
                color={isOutgoing ? '#dbeafe' : '#64748b'}
              />
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 12,
    marginTop: 5,
  },
  deleteButton: { padding: 6 },
  bubble: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 20,
    marginBottom: 10,
    maxWidth: '80%',
  },
  userName: {
    fontSize: 12,
    fontWeight: 'bold',
    marginBottom: 2,
    color: '#64748b',
    opacity: 0.8,
  },
  messageText: {
    fontSize: 16,
    lineHeight: 23,
  },
  myBubble: {
    alignSelf: 'flex-end',
    backgroundColor: '#2563eb',
    borderBottomRightRadius: 6,
  },
  theirBubble: {
    alignSelf: 'flex-start',
    backgroundColor: '#ffffff',
    borderBottomLeftRadius: 6,
  },
  myText: { color: '#fff' },
  theirText: { color: '#172b4d' },
  time: { fontSize: 11, color: '#64748b', alignSelf: 'flex-end', marginTop: 5 },
  outgoingTime: { color: '#dbeafe' },
});
