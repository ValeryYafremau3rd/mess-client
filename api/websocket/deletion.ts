import type { Socket } from 'socket.io-client';
import { socket } from './client';
import { syncChannelRooms } from './channels';
import api from '@/api/rest/client';
import { ENDPOINTS } from '@/api/endpoints';
import { clearLocalHistory } from '@/api/local-history';
import { useMessageStore } from '@/store/message.strore';
import useAuthStore from '@/store/account.store';
import { queryClient } from '@/api/query-client';
import type { ChatMessage } from '@/components/chat/message-presentation';

type Deletion = { chatId: string; messageId?: string; cutoff: number };

/** Token renewal preserves the account owning an established socket. */
function accountScope() {
  const { token, account } = useAuthStore.getState();
  return token && account.id !== undefined ? String(account.id) : '';
}

export async function applyDeletion(data: Deletion) {
  if (!data?.chatId || !Number.isFinite(data.cutoff)) return;
  if (!data.messageId) return clearLocalHistory(data.chatId, data.cutoff);
  await useMessageStore.getState().deleteMessage(data.messageId);
  if (data.chatId.startsWith('channel:')) {
    queryClient.setQueriesData(
      { queryKey: ['channel-posts', data.chatId.slice(8)] },
      (current: any) =>
        current && {
          ...current,
          pages: current.pages.map((page: any) => ({
            ...page,
            items: page.items.filter((post: any) => post.id !== data.messageId),
          })),
        },
    );
  }
}

export function listenDeletions(connection: Socket) {
  const owner = accountScope();
  connection.on('CHAT_DELETED', (data: Deletion) => {
    if (owner && accountScope() === owner) void applyDeletion(data);
  });
}

async function requestDeletion(chatId: string, messageId?: string) {
  const connection = socket;
  const owner = accountScope();
  if (!connection?.connected)
    throw new Error('Connect before deleting for recipients');
  let ticket: string | undefined;
  if (chatId.startsWith('group:')) {
    ticket = (
      await api.get<{ ticket: string }>(ENDPOINTS.groups.grant(chatId.slice(6)))
    ).data.ticket;
  } else if (chatId.startsWith('channel:')) {
    await syncChannelRooms(connection);
  }
  if (!owner || accountScope() !== owner || connection !== socket)
    throw new Error('Account changed');
  const result = await connection
    .timeout(10000)
    .emitWithAck('DELETE_CHAT', { chatId, messageId, ticket });
  if (!result?.success) throw new Error(result?.error || 'Deletion failed');
  if (accountScope() === owner && connection === socket)
    await applyDeletion(result.deletion);
}

export async function deleteChatHistory(
  chatId: string,
  forRecipients: boolean,
) {
  if (forRecipients) await requestDeletion(chatId);
  else await clearLocalHistory(chatId);
}

export async function deleteChatMessage(
  message: ChatMessage & { channelId?: string },
  forRecipients: boolean,
) {
  if (!forRecipients)
    return useMessageStore.getState().deleteMessage(message.id);
  const self = String(useAuthStore.getState().account.id);
  const chatId = message.channelId
    ? 'channel:' + message.channelId
    : message.groupId
      ? 'group:' + message.groupId
      : String(String(message.from) === self ? message.to : message.from);
  await requestDeletion(chatId, message.id);
}
