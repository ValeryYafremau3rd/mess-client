import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import ChatImage from './chat-image.component';
import type { MessageImage } from '@/api/files/image-crypto';

export default function ChatMessageBubble({
  message,
}: {
  message: {
    id: string;
    from: string | number;
    to?: string | number;
    groupId?: string;
    sender: { name: string };
    message?: string;
    image?: MessageImage;
  };
}) {
  return (
    <View
      style={[
        styles.bubble,
        message.sender.name === 'Me' ? styles.myBubble : styles.theirBubble, // compare by id
      ]}
    >
      <View>
        {message.sender.name !== 'Me' && (
          <Text style={styles.userName}>{message.sender.name}</Text>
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
            style={[
              styles.messageText,
              message.sender.name === 'Me' ? styles.myText : styles.theirText,
            ]}
          >
            {message.message}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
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
});
