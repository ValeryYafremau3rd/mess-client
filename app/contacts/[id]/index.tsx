import ChatActionsMenu from '@/components/chat/chat-actions-menu.component';
import ConversationScreen from '@/components/conversation-screen.component';
import { QUERY_KEYS } from '@/api/query-keys.constants';
import { getUserById } from '@/api/rest/users.api';
import { sendMessage } from '@/api/websocket/messages';
import ChatMessageList from '@/components/chat/chat-message-list.component';
import InputMessage from '@/components/input-message.component';
import Avatar from '@/components/avatar.component';
import { useChatHistory } from '@/hooks/chats/useChatHistory';
import useAuthStore from '@/store/account.store';
import { useMessageStore } from '@/store/message.strore';
import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import AccountGate from '@/components/account-gate.component';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ImagePickerAsset } from 'expo-image-picker';

/**
 * Gate a private conversation behind account access.
 *
 * @returns The corresponding screen or application layout.
 */
export default function ChatScreenPage() {
  return (
    <AccountGate>
      <ChatScreenContent />
    </AccountGate>
  );
}

/**
 * Load a contact profile and local private-message history, then send encrypted text or images.
 *
 * @returns The corresponding screen or application layout.
 */
function ChatScreenContent() {
  const { id } = useLocalSearchParams();
  const chatId = String(id);
  const [sendError, setSendError] = useState('');

  const { data: chat } = useQuery({
    queryKey: [QUERY_KEYS.REST.CHAT, id],
    queryFn: () => getUserById(Number(id)),
    enabled: !!id,
  });

  const user = useAuthStore((state) => state.account);
  const addMessageToChat = useMessageStore((state) => state.addMessageToChat);

  const { messages } = useChatHistory(chatId);

  /**
   * Send a private message and persist the accepted sender copy; display and rethrow failures so the composer retains its draft.
   *
   * @param text - Message text or optional image caption.
   * @param [image] - Optional selected image.
   * @returns A promise that resolves after the operation completes.
   */
  const handleSendMessage = async (text: string, image?: ImagePickerAsset) => {
    try {
      setSendError('');
      const optimisticMsg = await sendMessage(user, chatId, text, image);
      await addMessageToChat(String(id), optimisticMsg);
    } catch (err) {
      console.error('Failed to send', err);
      setSendError(
        err instanceof Error ? err.message : 'Message could not be sent',
      );
      throw err;
    }
  };

  return (
    <ConversationScreen>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.navigate('/contacts')}
          accessibilityRole="button"
          accessibilityLabel="Back to contacts"
          style={styles.backButton}
        >
          <Ionicons name="chevron-back" size={24} color="#2563eb" />
        </Pressable>
        <Avatar
          userId={chatId}
          name={chat?.name}
          avatar={chat?.avatar}
          size={40}
        />
        <Text style={styles.headerText} numberOfLines={1}>
          {chat?.name || 'Conversation'}
        </Text>
        <ChatActionsMenu chatId={chatId} title={chat?.name || 'Conversation'} />
      </View>

      <ChatMessageList
        messages={messages}
        hasNextPage={false}
        isFetchingNextPage={false}
        fetchNextPage={() => {}}
      />

      {sendError ? (
        <Text style={{ color: '#b91c1c', padding: 12 }}>{sendError}</Text>
      ) : null}
      <InputMessage sendMessage={handleSendMessage} />
    </ConversationScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderColor: '#e8edf4',
  },
  headerText: {
    fontWeight: '600',
    fontSize: 17,
    color: '#172b4d',
    flex: 1,
  },
  backButton: { padding: 4 },
});
