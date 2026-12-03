import { useMessageStore } from '@/store/message.strore';
import type ChatMessageBubble from '@/components/chat/chat-message-bubble.components';

const EMPTY_MESSAGES: Parameters<typeof ChatMessageBubble>[0]['message'][] = [];

/**
 * Subscribe to locally persisted messages for one conversation.
 *
 * @param id - Contact identifier or group-prefixed conversation key.
 * @returns The conversation messages, using a stable empty array when absent.
 */
export const useChatHistory = (id: string) => {
  const messages = useMessageStore(
    (state) => state.chats[id] || EMPTY_MESSAGES,
  );

  return {
    messages,
  };
};
