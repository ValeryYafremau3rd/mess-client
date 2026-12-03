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
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import AccountGate from '@/components/account-gate.component';
import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ImagePickerAsset } from 'expo-image-picker';

export default function ChatScreenPage() {
  return (
    <AccountGate>
      <ChatScreenContent />
    </AccountGate>
  );
}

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

  const formattedMessages = useMemo(() => {
    return messages.map((item) => ({
      ...item,
      sender: {
        id: item.sender?.id,
        name: String(item.from) === chatId ? item.sender?.name : 'Me',
      },
    }));
  }, [messages, chatId]);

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
      </View>

      <ChatMessageList
        messages={formattedMessages}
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
    paddingTop: 50,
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
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 15,
    backgroundColor: '#e5edff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#2563eb', fontSize: 18, fontWeight: '600' },
});
