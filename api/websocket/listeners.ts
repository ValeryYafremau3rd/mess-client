import useAuthStore from '@/store/account.store';
import { useMessageStore } from '@/store/message.strore';
import { Socket } from 'socket.io-client';
import { MESSAGE_TTL_MS } from './message-retention';
import {
  generateAndRegisterKeys,
  replenishPreKeys,
  decryptPayload,
} from './signal/signal';
import { validImageAttachment } from '@/api/files/image-crypto';

const groupReceivers = new WeakMap<Socket, (envelope: any) => Promise<void>>();
/**
 * Replay group envelopes sequentially through the receive queue registered for this socket.
 *
 * @param socket - Connection with installed message listeners.
 * @param envelopes - Group-history envelopes ordered oldest first.
 * @returns A promise that resolves after the operation completes.
 * @throws When no group receiver has been registered for the socket.
 */
export async function receiveGroupHistory(socket: Socket, envelopes: any[]) {
  const receive = groupReceivers.get(socket);
  if (!receive) throw new Error('Message receiver unavailable');
  for (const envelope of envelopes) await receive(envelope);
}

/**
 * Register serialized decryption, persistence and key-maintenance queues for a socket. Acknowledge direct messages only after successful local storage.
 *
 * @param socket - Socket connection receiving messages and key requests.
 * @returns No value; updates the associated state or resources.
 */
export const listen = function (socket: Socket) {
  let receiveQueue = Promise.resolve();
  let keyQueue = Promise.resolve();
  /**
   * Read the account currently owning the receiving session.
   *
   * @returns The current account identifier, if present.
   */
  const userId = () => useAuthStore.getState().account?.id;

  /**
   * Validate routing and decrypted metadata, persist a nonduplicate message, and acknowledge a direct delivery only after persistence.
   *
   * @param envelope - Untrusted direct or group delivery envelope.
   * @returns A promise that resolves after the operation completes.
   * @throws When ciphertext, routing metadata or attachment metadata cannot be validated.
   */
  const receive = async (envelope: any) => {
    const owner = String(userId());

    if (!socket.connected || String(envelope.to) !== owner) return;

    const deliveryId = String(envelope._id);
    const createdAt = Date.parse(envelope.createdAt);

    if (!Number.isFinite(createdAt) || createdAt <= Date.now() - MESSAGE_TTL_MS)
      return;
    if (!useMessageStore.persist.hasHydrated()) {
      await useMessageStore.persist.rehydrate();
    }

    const remoteId = String(envelope.from);
    const isGroup = envelope.groupId !== undefined;

    if (isGroup && !/^\d+$/.test(String(envelope.groupId))) return;

    const hasExpiredGroupEnvelope =
      isGroup &&
      (!Number.isFinite(Date.parse(envelope.expiresAt)) ||
        Date.parse(envelope.expiresAt) <= Date.now());

    if (hasExpiredGroupEnvelope) return;

    const chatId = isGroup ? `group:${envelope.groupId}` : remoteId;
    const existing = useMessageStore.getState().chats[chatId] || [];

    const duplicate = existing.find(
      (message) =>
        message.deliveryId === deliveryId ||
        (envelope.id && message.id === envelope.id),
    );

    if (duplicate) {
      // Retry a previous failed disk write before acknowledging a duplicate.
      await useMessageStore.getState().addMessageToChat(chatId, duplicate);
    } else {
      const decrypted = await decryptPayload(envelope.payload, remoteId);

      // Bind encrypted metadata to the authenticated routing envelope.
      const hasInvalidMessageMetadata =
        !decrypted ||
        typeof decrypted !== 'object' ||
        String(decrypted.from) !== remoteId ||
        (isGroup && String(decrypted.to) !== owner) ||
        (isGroup
          ? String(decrypted.groupId) !== String(envelope.groupId) ||
            decrypted.version !== envelope.version
          : decrypted.groupId !== undefined) ||
        (decrypted.to !== undefined && String(decrypted.to) !== owner) ||
        (envelope.id && decrypted.id !== envelope.id) ||
        typeof decrypted.message !== 'string' ||
        !decrypted.id;

      if (hasInvalidMessageMetadata) {
        throw new Error('Encrypted message metadata does not match its sender');
      }
      if (isGroup && decrypted.message.length > 4000)
        throw new Error('Invalid group message');

      const hasInvalidAttachmentMetadata =
        decrypted.images !== undefined ||
        (decrypted.image &&
          (!validImageAttachment(decrypted.image, decrypted.id) ||
            envelope.attachmentId !== decrypted.image.id ||
            envelope.type !== 'IMAGE')) ||
        (!decrypted.image && envelope.type === 'IMAGE');

      if (hasInvalidAttachmentMetadata) {
        throw new Error('Invalid image attachment');
      }
      if (String(userId()) !== owner || !socket.connected) return;

      await useMessageStore.getState().addMessageToChat(chatId, {
        ...decrypted,
        from: remoteId,
        to: owner,
        sender: {
          id: remoteId,
          name: decrypted.sender?.name || `User ${remoteId}`,
        },
        deliveryId,
        createdAt: envelope.createdAt,
        ...(isGroup ? { expiresAt: envelope.expiresAt } : {}),
      });
    }
    // Do not discard server copies when decryption or local persistence fails.
    if (!isGroup)
      await socket.timeout(10000).emitWithAck('ACK_MESSAGE', deliveryId);
  };

  /**
   * Append an envelope to the receive queue so Signal session updates cannot race; log failures without discarding later deliveries.
   *
   * @param envelope - Incoming direct or group envelope.
   * @returns A promise that resolves after the operation completes.
   */
  const enqueue = (envelope: any) => {
    receiveQueue = receiveQueue
      .then(() => receive(envelope))
      .catch((error) => {
        console.error('Message receipt failed:', error);
      });
    return receiveQueue;
  };

  groupReceivers.set(socket, enqueue);
  socket.on('GROUP_MESSAGE', enqueue);
  socket.on('MESSAGE', enqueue);
  socket.on('PENDING_MESSAGES', (messages: any[]) => {
    if (Array.isArray(messages)) messages.forEach(enqueue);
  });

  socket.on('REQUEST_REGISTRATION', () => {
    keyQueue = keyQueue
      .then(async () => {
        const id = userId();
        if (socket.connected && id) await generateAndRegisterKeys(id, 1, 20);
      })
      .catch((error) => console.error('Registration failed:', error));
  });

  socket.on('REQUEST_PREKEYS', (data: { lastKeyId: number }) => {
    keyQueue = keyQueue
      .then(async () => {
        const id = userId();
        if (socket.connected && id)
          await replenishPreKeys(id, data.lastKeyId, 20);
      })
      .catch((error) => console.error('Prekey replenishment failed:', error));
  });
};
