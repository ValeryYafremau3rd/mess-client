import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { messageTime, retainMessages } from '@/api/websocket/message-retention';

interface MessageState {
  chats: Record<string, any[]>;
  addMessageToChat: (chatId: string, message: any) => Promise<void>;
  pruneExpired: () => void;
  clearChat: (chatId: string) => void;
  deleteAll: () => void;
}

export const useMessageStore = create<MessageState>()(
  persist(
    (set) => ({
      chats: {},
      addMessageToChat: async (chatId, message) => {
        // persist's set returns its storage write; wait before acknowledging delivery.
        await set((state) => {
          const chats = retainMessages(state.chats);
          const key = String(chatId);
          const existing = chats[key] || [];
          if (message.id && existing.some((item) => item.id === message.id))
            return { chats };
          const next = {
            ...message,
            localTimestamp: message.localTimestamp || Date.now(),
          };
          return {
            chats: retainMessages({
              ...chats,
              [key]: [...existing, next].sort(
                (a, b) => messageTime(b) - messageTime(a),
              ),
            }),
          };
        });
      },
      pruneExpired: () =>
        set((state) => ({ chats: retainMessages(state.chats) })),
      clearChat: (chatId) =>
        set((state) => {
          const chats = { ...state.chats };
          delete chats[String(chatId)];
          return { chats };
        }),
      deleteAll: () => set({ chats: {} }),
    }),
    {
      name: 'chat-storage',
      storage: createJSONStorage(() => AsyncStorage),
      merge: (persisted: any, current) => ({
        ...current,
        chats: retainMessages(persisted?.chats || {}),
      }),
    },
  ),
);
