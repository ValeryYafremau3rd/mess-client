import { ENDPOINTS } from '@/api/endpoints';
import api from './rest/client';
import { socket } from './websocket/client';
import { syncChannelRooms } from './websocket/channels';
import { gqlRequest } from './graphql/request';
import { SEARCH_CHANNELS_QUERY } from './graphql/queries';
import useAuthStore from '@/store/account.store';
import type { ImagePickerAsset } from 'expo-image-picker';
import { Buffer } from 'buffer';
import { inspectImage, PublicImageAttachment } from './files/image-crypto';
import { uploadChannelImage, deleteUploadedImage } from './files/client';

export type Channel = {
  id: string;
  name: string;
  description: string;
  ownerId: string;
  ownerName: string;
  isOwner: boolean;
  subscribed: boolean;
  subscriberCount: number;
  expiresAt: string;
  logo?: string | null;
};
export type ChannelPost = {
  id: string;
  _id: string;
  channelId: string;
  from: string;
  to: string;
  message: string;
  sender: { id: string; name: string };
  createdAt: string;
  expiresAt: string;
  image?: PublicImageAttachment;
};
export type ChannelPage = {
  items: Channel[];
  nextCursor: string | string[] | null;
};
export type ChannelPostPage = {
  items: ChannelPost[];
  nextCursor: string | null;
};

/**
 * Load subscribed channels or search public channels, then annotate search results with ownership and subscription state.
 *
 * @param search - Channel-name search text; empty text loads subscribed channels.
 * @param cursor - Pagination cursor from the corresponding listing or search, or null for the first page.
 * @returns A page of channels and the cursor for the next page.
 */
export async function fetchChannels(
  search: string,
  cursor: string | string[] | null,
) {
  if (search.trim()) {
    const userId = String(useAuthStore.getState().account.id);
    const [data, subscriptions] = await Promise.all([
      gqlRequest<{
        searchChannels: {
          items: Omit<Channel, 'subscribed' | 'isOwner'>[];
          nextCursor: string[] | null;
        };
      }>(SEARCH_CHANNELS_QUERY, { name: search.trim(), limit: 50, cursor }),
      api.get<{ ids: string[] }>(ENDPOINTS.channels.subscriptions),
    ]);
    const subscribed = new Set(subscriptions.data.ids);
    return {
      ...data.searchChannels,
      items: data.searchChannels.items.map((channel) => ({
        ...channel,
        isOwner: channel.ownerId === userId,
        subscribed: subscribed.has(channel.id),
      })),
    };
  }
  return (
    await api.get<ChannelPage>(ENDPOINTS.channels.mine, {
      params: { cursor: typeof cursor === 'string' ? cursor : undefined },
    })
  ).data;
}
/**
 * Fetch the current public profile and subscription state of a channel.
 *
 * @param id - Channel identifier.
 * @returns The channel profile.
 */
export async function fetchChannel(id: string) {
  return (await api.get<Channel>(ENDPOINTS.channels.detail(id))).data;
}
/**
 * Subscribe the current account to a channel.
 *
 * @param id - Channel identifier.
 * @returns The updated channel profile.
 */
export async function subscribeChannel(id: string) {
  return (await api.post<Channel>(ENDPOINTS.channels.subscription(id))).data;
}
/**
 * Remove the current account from a channel subscription.
 *
 * @param id - Channel identifier.
 * @returns The updated channel profile.
 */
export async function unsubscribeChannel(id: string) {
  return (await api.delete<Channel>(ENDPOINTS.channels.subscription(id))).data;
}
/**
 * Delete a channel owned by the current account.
 *
 * @param id - Channel identifier.
 * @returns A promise that resolves after the operation completes.
 */
export async function deleteChannel(id: string) {
  await api.delete(ENDPOINTS.channels.detail(id));
}
/**
 * Request a page of unexpired channel posts through the connected socket.
 *
 * @param id - Channel identifier.
 * @param cursor - History cursor from the previous page, or null for the newest page.
 * @returns The post page and its next history cursor.
 */
export async function fetchChannelPosts(id: string, cursor: string | null) {
  if (!socket?.connected) throw new Error('Connect to retrieve messages');
  const result = await socket
    .timeout(10000)
    .emitWithAck('CHANNEL_HISTORY', { channelId: id, cursor });
  if (!result?.success) throw new Error(result?.error || 'History unavailable');
  return {
    items: result.items,
    nextCursor: result.nextCursor,
  } as ChannelPostPage;
}
/**
 * Publish a channel broadcast with an optional public image. Refresh permissions before sending and remove abandoned uploads when publication has not started.
 *
 * @param id - Channel identifier.
 * @param body - Client-generated message identifier and broadcast text.
 * @param [selectedImage] - Optional image selected for the broadcast.
 * @returns The accepted channel post.
 */
export async function publishChannelPost(
  id: string,
  body: { id: string; message: string },
  selectedImage?: ImagePickerAsset,
) {
  if (!socket?.connected)
    throw new Error('Connect before publishing a broadcast');

  const accountId = useAuthStore.getState().account.id;
  const grant = await syncChannelRooms(socket);

  if (!grant) throw new Error('Refresh channel permissions');

  let attachmentId: string | undefined;
  let emitted = false;

  try {
    if (selectedImage) {
      if (!selectedImage.base64) throw new Error('Image could not be read');
      const bytes = new Uint8Array(Buffer.from(selectedImage.base64, 'base64'));
      const { mediaType } = inspectImage(bytes);
      attachmentId = (
        await uploadChannelImage(bytes, id, grant.ticket, body.id, mediaType)
      ).id;
    }
    if (!socket.connected || useAuthStore.getState().account.id !== accountId)
      throw new Error('Account changed');
    emitted = true;
    const result = await socket.timeout(10000).emitWithAck('CHANNEL_PUBLISH', {
      channelId: id,
      ...body,
      ...(attachmentId ? { attachmentId } : {}),
    });
    if (!result?.success)
      throw new Error(
        typeof result?.error === 'string'
          ? result.error
          : 'Broadcast was not accepted',
      );
    return result.post as ChannelPost;
  } catch (error) {
    if (attachmentId && !emitted)
      await deleteUploadedImage(attachmentId).catch(() => {});
    throw error;
  }
}
