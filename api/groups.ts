import { ENDPOINTS } from '@/api/endpoints';
import api from './rest/client';
import { socket } from './websocket/client';
import { encryptPayload } from './websocket/signal/signal';
import { receiveGroupHistory } from './websocket/listeners';
import { randomUUID } from 'expo-crypto';
import useAuthStore from '@/store/account.store';
import { useMessageStore } from '@/store/message.strore';
import type { ImagePickerAsset } from 'expo-image-picker';
import { Buffer } from 'buffer';
import { encryptImage, ImageAttachment } from './files/image-crypto';
import { uploadGroupImage, deleteUploadedImage } from './files/client';

export type GroupMember = { id: string; name: string };
export type Group = {
  id: string;
  name: string;
  description: string;
  ownerId: string;
  isOwner: boolean;
  version: number;
  expiresAt: string;
  members: GroupMember[];
  logo: string | null;
};
type GroupGrant = Group & { ticket: string };

/**
 * List private groups available to the current account.
 *
 * @returns The group-list response.
 */
export async function fetchGroups() {
  return (
    await api.get<{ items: Omit<Group, 'members' | 'expiresAt'>[] }>(
      ENDPOINTS.groups.root,
    )
  ).data;
}
/**
 * Fetch a private group profile and its active member list.
 *
 * @param id - Group identifier.
 * @returns The group profile and member snapshot.
 */
export async function fetchGroup(id: string) {
  return (await api.get<Group>(ENDPOINTS.groups.detail(id))).data;
}
/**
 * Invite an account to a private group.
 *
 * @param id - Group identifier.
 * @param userId - Account identifier to invite.
 * @returns The updated group profile.
 */
export async function addGroupMember(id: string, userId: string) {
  return (await api.post<Group>(ENDPOINTS.groups.member(id, userId))).data;
}
/**
 * Remove an account from a private group.
 *
 * @param id - Group identifier.
 * @param userId - Account identifier to remove.
 * @returns A promise that resolves after the operation completes.
 */
export async function removeGroupMember(id: string, userId: string) {
  await api.delete(ENDPOINTS.groups.member(id, userId));
}
/**
 * Leave a private group and clear its locally stored chat after the server accepts the change.
 *
 * @param id - Group identifier.
 * @returns A promise that resolves after the operation completes.
 */
export async function leaveGroup(id: string) {
  await api.delete(ENDPOINTS.groups.leave(id));
  useMessageStore.getState().clearChat(`group:${id}`);
}
/**
 * Delete an owned group and clear its locally stored chat after server confirmation.
 *
 * @param id - Group identifier.
 * @returns A promise that resolves after the operation completes.
 */
export async function deleteGroup(id: string) {
  await api.delete(ENDPOINTS.groups.detail(id));
  useMessageStore.getState().clearChat(`group:${id}`);
}

/**
 * Encrypt a separate message copy for every other active member, publish the group message, and persist the accepted sender copy.
 *
 * @param groupId - Target group identifier.
 * @param text - Message text or optional image caption.
 * @param [selectedImage] - Optional image encrypted once and shared through the encrypted copies.
 * @returns A promise that resolves after the operation completes.
 */
export async function sendGroupMessage(
  groupId: string,
  text: string,
  selectedImage?: ImagePickerAsset,
) {
  if (!socket?.connected) throw new Error('Connect before sending');

  const message = text.trim();
  const hasInvalidGroupContent =
    (!message && !selectedImage) || message.length > 4000;

  if (hasInvalidGroupContent)
    throw new Error('Use up to 4000 characters or one image');

  const account = useAuthStore.getState().account;
  const owner = String(account.id);
  const grant = (await api.get<GroupGrant>(ENDPOINTS.groups.grant(groupId)))
    .data;

  const metadata = {
    id: randomUUID(),
    groupId,
    version: grant.version,
    from: owner,
    sender: { id: owner, name: account.name },
    message,
  };

  let image: ImageAttachment | undefined;
  let emitted = false;

  try {
    if (selectedImage) {
      if (!selectedImage.base64) throw new Error('Image could not be read');
      const encrypted = encryptImage(
        new Uint8Array(Buffer.from(selectedImage.base64, 'base64')),
        { messageId: metadata.id, from: owner, to: `group:${groupId}` },
      );
      const stored = await uploadGroupImage(
        encrypted.ciphertext,
        groupId,
        grant.ticket,
        metadata.id,
        encrypted.mediaType,
      );
      image = {
        ...stored,
        version: 1,
        key: encrypted.key,
        nonce: encrypted.nonce,
      };
    }

    const content = { ...metadata, ...(image ? { image } : {}) };
    const copies = [];

    for (const member of grant.members) {
      if (member.id === owner) continue;
      try {
        copies.push({
          to: member.id,
          payload: await encryptPayload(member.id, {
            ...content,
            to: member.id,
          }),
        });
      } catch (reason) {
        const detail =
          reason instanceof Error ? reason.message : 'Encryption failed';
        throw new Error(
          `Cannot encrypt for ${member.name || `member ${member.id}`}: ${detail}`,
        );
      }
    }

    if (
      !socket.connected ||
      String(useAuthStore.getState().account.id) !== owner
    )
      throw new Error('Account changed');

    emitted = true;

    const accepted = await socket.timeout(10000).emitWithAck('GROUP_SEND', {
      groupId,
      id: metadata.id,
      version: grant.version,
      ticket: grant.ticket,
      copies,
      ...(image ? { attachmentId: image.id } : {}),
    });

    if (!accepted?.success)
      throw new Error(
        typeof accepted?.error === 'string'
          ? accepted.error
          : 'Message not accepted',
      );

    await useMessageStore.getState().addMessageToChat(`group:${groupId}`, {
      ...content,
      createdAt: accepted.createdAt,
      expiresAt: accepted.expiresAt,
    });
  } catch (error) {
    if (image && !emitted) await deleteUploadedImage(image.id).catch(() => {});
    throw error;
  }
}

// Replay oldest first, through the same receive queue as private chats: Signal
// sessions are shared and must not race while decrypting history/live messages.
/**
 * Replay all available group-history pages through the same serialized receive queue used for live messages.
 *
 * @param groupId - Group identifier whose history should be replayed.
 * @returns A promise that resolves after the operation completes.
 */
export async function retrieveGroupMessages(groupId: string) {
  if (!socket?.connected) throw new Error('Connect to retrieve messages');
  const connection = socket;
  const accountId = String(useAuthStore.getState().account.id);
  const grant = (await api.get<GroupGrant>(ENDPOINTS.groups.grant(groupId)))
    .data;
  let cursor: string | null = null;
  do {
    if (
      !connection.connected ||
      String(useAuthStore.getState().account.id) !== accountId
    )
      return;
    const page: any = await connection
      .timeout(10000)
      .emitWithAck('GROUP_HISTORY', { groupId, ticket: grant.ticket, cursor });
    if (!page?.success) throw new Error(page?.error || 'History unavailable');
    await receiveGroupHistory(connection, page.items);
    cursor = page.nextCursor;
  } while (cursor);
}
