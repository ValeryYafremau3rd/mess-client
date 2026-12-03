import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  MESSAGE_TTL_MS,
  messageTime,
  retainMessages,
} from '@/api/websocket/message-retention';

/** Keep deletion markers until the corresponding messages can no longer be retained. */
function retainDeleted(deleted: Record<string, number>, now = Date.now()) {
  return Object.fromEntries(
    Object.entries(deleted).filter(([, expiry]) => expiry > now),
  );
}

interface MessageState {
  chats: Record<string, any[]>;
  deletedMessages: Record<string, number>;
  clearedBefore: number;
  clearedChats: Record<string, number>;
  clearHistory: (additionalIds?: string[]) => Promise<void>;
  deleteChat: (
    chatId: string,
    additionalIds?: string[],
    cutoff?: number,
  ) => Promise<void>;
  deleteMessage: (messageId: string) => Promise<void>;
  addMessageToChat: (chatId: string, message: any) => Promise<void>;
  pruneExpired: () => void;
  clearChat: (chatId: string) => void;
  deleteAll: () => void;
}

export const useMessageStore = create<MessageState>()(
  persist(
    (set) => ({
      chats: {},
      deletedMessages: {},
      clearedBefore: 0,
      clearedChats: {},
      /** Clear one conversation locally, retaining a cutoff for delayed deliveries. */
      deleteChat: async (chatId, additionalIds = [], cutoff = Date.now()) => {
        await set((state) => {
          const now = Date.now();
          const chats = { ...state.chats };
          const ids = [
            ...additionalIds,
            ...(chats[chatId] || [])
              .filter((message) => messageTime(message) <= cutoff)
              .map((message) => message.id),
          ].filter(Boolean);
          const remaining = (chats[chatId] || []).filter(
            (message) => messageTime(message) > cutoff,
          );
          if (remaining.length) chats[chatId] = remaining;
          else delete chats[chatId];
          return {
            chats,
            clearedChats: {
              ...state.clearedChats,
              [chatId]: Math.max(cutoff, state.clearedChats[chatId] || 0),
            },
            deletedMessages: {
              ...retainDeleted(state.deletedMessages, now),
              ...Object.fromEntries(
                ids.map((id) => [id, now + MESSAGE_TTL_MS]),
              ),
            },
          };
        });
      },
      /** Clear local history while preventing old deliveries and history refreshes from restoring it. */
      clearHistory: async (additionalIds = []) => {
        await set((state) => {
          const now = Date.now();
          const ids = [
            ...additionalIds,
            ...Object.values(state.chats).flatMap((messages) =>
              messages.map((message) => message.id),
            ),
          ].filter(Boolean);
          return {
            chats: {},
            clearedBefore: now,
            deletedMessages: {
              ...retainDeleted(state.deletedMessages, now),
              ...Object.fromEntries(
                ids.map((id) => [id, now + MESSAGE_TTL_MS]),
              ),
            },
          };
        });
      },
      deleteMessage: async (messageId) => {
        await set((state) => ({
          chats: Object.fromEntries(
            Object.entries(state.chats)
              .map(
                ([key, messages]) =>
                  [
                    key,
                    messages.filter((message) => message.id !== messageId),
                  ] as const,
              )
              .filter(([, messages]) => messages.length > 0),
          ),
          deletedMessages: {
            ...retainDeleted(state.deletedMessages),
            [messageId]: Date.now() + MESSAGE_TTL_MS,
          },
        }));
      },
      /**
       * Prune expired messages, deduplicate by message ID, sort newest first and wait for the storage write before acknowledging delivery.
       *
       * @param chatId - Conversation key for a private chat or group.
       * @param message - Validated message to add to the local conversation.
       * @returns A promise that resolves after the operation completes.
       */
      addMessageToChat: async (chatId, message) => {
        // persist's set returns its storage write; wait before acknowledging delivery.
        await set((state) => {
          const chats = retainMessages(state.chats);
          const key = String(chatId);
          const existing = chats[key] || [];
          if (state.deletedMessages[message.id] > Date.now()) return { chats };
          const cutoff = Math.max(
            state.clearedBefore,
            state.clearedChats[key] || 0,
          );
          if (cutoff && messageTime(message) && messageTime(message) <= cutoff)
            return { chats };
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
      /**
       * Remove expired messages and empty conversations from local persisted state.
       *
       * @returns No value; updates the associated state or resources.
       */
      pruneExpired: () =>
        set((state) => ({
          chats: retainMessages(state.chats),
          deletedMessages: retainDeleted(state.deletedMessages),
        })),
      /**
       * Remove one conversation from local persisted state.
       *
       * @param chatId - Conversation key to clear.
       * @returns No value; updates the associated state or resources.
       */
      clearChat: (chatId) =>
        set((state) => {
          const chats = { ...state.chats };
          delete chats[String(chatId)];
          return { chats };
        }),
      /**
       * Clear all locally persisted conversations.
       *
       * @returns No value; updates the associated state or resources.
       */
      deleteAll: () =>
        set({
          chats: {},
          deletedMessages: {},
          clearedBefore: 0,
          clearedChats: {},
        }),
    }),
    {
      name: 'chat-storage',
      storage: createJSONStorage(() => AsyncStorage),
      /**
       * Restore persisted chats while filtering records that expired while the app was closed.
       *
       * @param persisted - Untrusted previously persisted message-store snapshot.
       * @param current - Freshly initialized message store including its actions.
       * @returns The current store actions combined with retained persisted chats.
       */
      merge: (persisted: any, current) => ({
        ...current,
        chats: retainMessages(persisted?.chats || {}),
        deletedMessages: retainDeleted(persisted?.deletedMessages || {}),
        clearedBefore: Number.isFinite(persisted?.clearedBefore)
          ? persisted.clearedBefore
          : 0,
        clearedChats: persisted?.clearedChats || {},
      }),
    },
  ),
);
