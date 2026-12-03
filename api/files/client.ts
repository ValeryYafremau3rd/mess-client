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

export async function uploadImage(
  ciphertext: Uint8Array,
  recipientId: string,
  messageId: string,
  mediaType: string,
) {
  return uploadAttachment(ciphertext, { recipientId, messageId, mediaType });
}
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
export async function uploadChannelImage(
  bytes: Uint8Array,
  channelId: string,
  ticket: string,
  messageId: string,
  mediaType: string,
) {
  return uploadAttachment(bytes, { channelId, messageId, mediaType }, ticket);
}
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
export async function downloadImage(id: string, signal?: AbortSignal) {
  const { data } = await files.get(ENDPOINTS.files.detail(id), {
    responseType: 'arraybuffer',
    signal,
    timeout: 30000,
  });
  return new Uint8Array(data);
}
export async function deleteUploadedImage(id: string) {
  await files.delete(ENDPOINTS.files.detail(id));
}
