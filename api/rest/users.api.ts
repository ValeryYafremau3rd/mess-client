import { ENDPOINTS } from '@/api/endpoints';
import api from './client';
import type { ImagePickerAsset } from 'expo-image-picker';

/**
 * Create a new temporary account on the selected backend.
 *
 * @returns The created user and access token.
 */
export const createUser = async () => {
  const { data } = await api.post(ENDPOINTS.users.root);
  return data;
};

/**
 * Renew the current account inactivity deadline and obtain a refreshed token.
 *
 * @returns The renewed user profile and access token.
 */
export const heartbeatAccount = async () => {
  const { data } = await api.post(ENDPOINTS.users.heartbeat);
  return data;
};

/**
 * Delete the authenticated account from the selected backend.
 *
 * @returns The server response; local account cleanup is handled by the caller.
 */
export const deleteUser = async () => {
  const { data } = await api.delete(ENDPOINTS.users.root);
  return data;
};

/**
 * Update the authenticated account display name.
 *
 * @param user - Display name to save.
 * @returns The updated account profile.
 */
export const updateUser = async (user: { name: string }) => {
  const { data } = await api.patch(ENDPOINTS.users.root, user);
  return data;
};

/**
 * Fetch the profile of an active account.
 *
 * @param userId - Account identifier.
 * @returns The requested user profile.
 */
export const getUserById = async (userId: number) => {
  const { data } = await api.get(ENDPOINTS.users.detail(userId));
  return data;
};

/**
 * Fetch active contacts saved by the current account.
 *
 * @returns The saved contact list.
 */
export const fetchMyContacts = async () => {
  const { data } = await api.get(ENDPOINTS.users.contacts);
  return data;
};

/**
 * Save an account in the current account contact list.
 *
 * @param contactId - Account identifier to add.
 * @returns The contact-addition response.
 */
export const addContact = async (contactId: number) => {
  const { data } = await api.post(ENDPOINTS.users.contact(contactId), {});
  return data;
};

/**
 * Remove a saved contact without deleting chat history.
 *
 * @param contactId - Account identifier to remove.
 * @returns The contact-removal response.
 */
export const removeContact = async (contactId: number) => {
  const { data } = await api.delete(ENDPOINTS.users.contact(contactId));
  return data;
};

/**
 * Upload a selected image as the current account avatar using a platform-appropriate multipart form.
 *
 * @param asset - Image-picker asset from the browser or native device.
 * @returns The updated account profile.
 */
export const uploadAvatar = async (asset: ImagePickerAsset) => {
  const form = new FormData();
  if (asset.file) {
    form.append('image', asset.file, asset.fileName || 'avatar.jpg');
  } else {
    form.append('image', {
      uri: asset.uri,
      name: asset.fileName || 'avatar.jpg',
      type: asset.mimeType || 'image/jpeg',
    } as any);
  }
  const { data } = await api.post(ENDPOINTS.users.avatar, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
};

/**
 * Remove the current account avatar.
 *
 * @returns The updated account profile.
 */
export const removeAvatar = async () => {
  const { data } = await api.delete(ENDPOINTS.users.avatar);
  return data;
};

/**
 * Fetch an active account avatar independently of its profile cache.
 *
 * @param id - Account identifier.
 * @returns The avatar data URL, or null when no avatar is set.
 */
export const fetchAvatar = async (
  id: string | number,
): Promise<string | null> => {
  const { data } = await api.get(ENDPOINTS.users.photo(id));
  return data.avatar;
};
