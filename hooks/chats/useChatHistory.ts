import { useMessageStore } from '@/store/message.strore';
import type ChatMessageBubble from '@/components/chat/chat-message-bubble.components';

const EMPTY_MESSAGES: Parameters<typeof ChatMessageBubble>[0]['message'][] = [];

export const useChatHistory = (id: string) => {
  const messages = useMessageStore(
    (state) => state.chats[id] || EMPTY_MESSAGES,
  );

  return {
    messages,
  };
};
