import axios from 'axios';
import useAuthStore from '@/store/account.store';
import { expireLocalAccount } from '@/api/account-expiry';
import { API_CONFIG } from '@/config/api';
import { ENDPOINTS } from '../endpoints';

const files = axios.create({ baseURL: API_CONFIG.files });
files.interceptors.request.use((config) => {
  config.baseURL = API_CONFIG.files;
  const token = useAuthStore.getState().token;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
files.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (
      error.response?.status === 401 &&
      error.config?.headers?.Authorization ===
        `Bearer ${useAuthStore.getState().token}`
    ) {
      await expireLocalAccount();
    }
    return Promise.reject(error);
  },
);

/**
 * Upload encrypted bytes for a private-chat image.
 *
 * @param ciphertext - AES-GCM ciphertext, including its authentication tag.
 * @param recipientId - Account allowed to receive the image.
 * @param messageId - Client-generated message identifier bound to this upload.
 * @param mediaType - Validated original image MIME type.
 * @returns Stored attachment metadata without encryption keys or nonces.
 */
export async function uploadImage(
  ciphertext: Uint8Array,
  recipientId: string,
  messageId: string,
  mediaType: string,
) {
  return uploadAttachment(ciphertext, { recipientId, messageId, mediaType });
}
/**
 * Upload an encrypted group image using the signed membership grant.
 *
 * @param ciphertext - AES-GCM ciphertext, including its authentication tag.
 * @param groupId - Target group identifier.
 * @param ticket - Signed grant identifying the group version and recipient snapshot.
 * @param messageId - Client-generated message identifier bound to this upload.
 * @param mediaType - Validated original image MIME type.
 * @returns Stored attachment metadata without encryption keys or nonces.
 */
export async function uploadGroupImage(
  ciphertext: Uint8Array,
  groupId: string,
  ticket: string,
  messageId: string,
  mediaType: string,
) {
  return uploadAttachment(
    ciphertext,
    { groupId, messageId, mediaType },
    ticket,
  );
}
/**
 * Upload unencrypted public image bytes for a channel broadcast.
 *
 * @param bytes - Validated JPEG, PNG or WebP bytes.
 * @param channelId - Target channel identifier.
 * @param ticket - Signed channel-owner upload grant.
 * @param messageId - Client-generated message identifier bound to this upload.
 * @param mediaType - Validated image MIME type.
 * @returns Stored attachment metadata without encryption keys or nonces.
 */
export async function uploadChannelImage(
  bytes: Uint8Array,
  channelId: string,
  ticket: string,
  messageId: string,
  mediaType: string,
) {
  return uploadAttachment(bytes, { channelId, messageId, mediaType }, ticket);
}
/**
 * Send attachment bytes with the current account token and an optional scoped upload grant.
 *
 * @param bytes - Public image bytes or encrypted private/group image bytes.
 * @param params - Target identifiers, message identifier and image MIME type.
 * @param [ticket] - Optional signed group or channel upload grant.
 * @returns Stored attachment metadata without encryption keys or nonces.
 */
async function uploadAttachment(
  bytes: Uint8Array,
  params: Record<string, string>,
  ticket?: string,
) {
  const { data } = await files.post(
    ENDPOINTS.files.root,
    Uint8Array.from(bytes).buffer,
    {
      headers: {
        'Content-Type': 'application/octet-stream',
        ...(ticket ? { 'X-Upload-Grant': ticket } : {}),
      },
      params,
      timeout: 30000,
    },
  );
  return data as {
    id: string;
    messageId: string;
    mediaType: string;
    bytes: number;
    expiresAt: string;
  };
}
/**
 * Download an authorized attachment without persisting the returned bytes.
 *
 * @param id - Attachment identifier.
 * @param [signal] - Optional signal for cancelling the download.
 * @returns The downloaded attachment bytes.
 */
export async function downloadImage(id: string, signal?: AbortSignal) {
  const { data } = await files.get(ENDPOINTS.files.detail(id), {
    responseType: 'arraybuffer',
    signal,
    timeout: 30000,
  });
  return new Uint8Array(data);
}
/**
 * Remove an abandoned attachment owned by the current account.
 *
 * @param id - Attachment identifier.
 * @returns A promise that resolves after the operation completes.
 */
export async function deleteUploadedImage(id: string) {
  await files.delete(ENDPOINTS.files.detail(id));
}
