import { ENDPOINTS } from '@/api/endpoints';
import api from './rest/client';
import type { ImagePickerAsset } from 'expo-image-picker';

export type ConversationKind = 'groups' | 'channels';
export type ConversationProfile = {
  id: string;
  name: string;
  description: string;
  logo?: string | null;
};

export async function fetchConversationLogo(
  kind: ConversationKind,
  id: string,
) {
  const { data } = await api.get<ConversationProfile>(
    ENDPOINTS[kind].detail(id),
  );
  return data.logo || null;
}

export async function saveConversation(
  kind: ConversationKind,
  id: string | undefined,
  details: { name: string; description: string },
  image?: ImagePickerAsset,
  removeLogo = false,
) {
  const form = new FormData();
  form.append('name', details.name);
  form.append('description', details.description);
  form.append('removeLogo', String(removeLogo));
  if (image) {
    if (image.file)
      form.append('image', image.file, image.fileName || 'logo.jpg');
    else
      form.append('image', {
        uri: image.uri,
        name: image.fileName || 'logo.jpg',
        type: image.mimeType || 'image/jpeg',
      } as any);
  }
  const { data } = await api.request<ConversationProfile>({
    method: id ? 'PATCH' : 'POST',
    url: id ? ENDPOINTS[kind].detail(id) : ENDPOINTS[kind].root,
    data: form,
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}
