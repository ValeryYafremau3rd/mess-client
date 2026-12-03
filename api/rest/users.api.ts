import { ENDPOINTS } from '@/api/endpoints';
import api from './client';
import type { ImagePickerAsset } from 'expo-image-picker';

export const createUser = async () => {
  const { data } = await api.post(ENDPOINTS.users.root);
  return data;
};

export const fetchProfile = async () => {
  const { data } = await api.get(ENDPOINTS.users.profile);
  return data;
};

export const heartbeatAccount = async () => {
  const { data } = await api.post(ENDPOINTS.users.heartbeat);
  return data;
};

export const deleteUser = async () => {
  const { data } = await api.delete(ENDPOINTS.users.root);
  return data;
};

export const updateUser = async (user: { name: string }) => {
  const { data } = await api.patch(ENDPOINTS.users.root, user);
  return data;
};

export const fetchAllUsers = async () => {
  const { data } = await api.get(ENDPOINTS.users.root);
  return data;
};

export const getUserById = async (userId: number) => {
  const { data } = await api.get(ENDPOINTS.users.detail(userId));
  return data;
};

export const fetchMyContacts = async () => {
  const { data } = await api.get(ENDPOINTS.users.contacts);
  return data;
};

export const addContact = async (contactId: number) => {
  const { data } = await api.post(ENDPOINTS.users.contact(contactId), {});
  return data;
};

export const removeContact = async (contactId: number) => {
  const { data } = await api.delete(ENDPOINTS.users.contact(contactId));
  return data;
};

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

export const removeAvatar = async () => {
  const { data } = await api.delete(ENDPOINTS.users.avatar);
  return data;
};

export const fetchAvatar = async (
  id: string | number,
): Promise<string | null> => {
  const { data } = await api.get(ENDPOINTS.users.photo(id));
  return data.avatar;
};
