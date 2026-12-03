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

/**
 * Fetch a group or channel profile to obtain its logo.
 *
 * @param kind - Group or channel endpoint family.
 * @param id - Conversation identifier.
 * @returns The logo data URL, or null when none is configured.
 */
export async function fetchConversationLogo(
  kind: ConversationKind,
  id: string,
) {
  const { data } = await api.get<ConversationProfile>(
    ENDPOINTS[kind].detail(id),
  );
  return data.logo || null;
}

/**
 * Create or update a group or channel profile using a multipart request.
 *
 * @param kind - Group or channel endpoint family.
 * @param id - Existing conversation identifier; undefined creates a new conversation.
 * @param details - Name and description to save.
 * @param [image] - Optional replacement logo selected by the user.
 * @param [removeLogo=false] - Whether to remove the current logo instead of preserving it.
 * @returns The saved conversation profile.
 */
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
