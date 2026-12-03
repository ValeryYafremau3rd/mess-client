import { randomUUID } from 'expo-crypto';
import { socket } from './client';
import { encryptPayload } from './signal/signal';
import type { ImagePickerAsset } from 'expo-image-picker';
import { Buffer } from 'buffer';
import { encryptImage, ImageAttachment } from '@/api/files/image-crypto';
import { uploadImage, deleteUploadedImage } from '@/api/files/client';

/**
 * Encrypt a private message, optionally upload an encrypted image, and wait for server acceptance. Preserve uploaded files when delivery may already have started.
 *
 * @param from - Current sender profile used inside the encrypted message.
 * @param to - Recipient account identifier.
 * @param message - Message text or optional image caption.
 * @param [selectedImage] - Optional image to encrypt and attach.
 * @returns The sender-side message with the accepted server creation time.
 * @throws When disconnected, encryption or upload fails, or the server rejects or times out the delivery.
 */
export async function sendMessage(
  from: any,
  to: string,
  message: string,
  selectedImage?: ImagePickerAsset,
) {
  if (!socket?.connected) throw new Error('Connect before sending a message');

  const metadata = {
    id: randomUUID(),
    from: String(from.id),
    to: String(to),
    sender: { id: from.id, name: from.name },
    message,
    createdAt: new Date().toISOString(),
  };

  let image: ImageAttachment | undefined;
  let emitted = false;

  try {
    if (selectedImage) {
      if (!selectedImage.base64)
        throw new Error('The selected image could not be read');
      const plain = new Uint8Array(Buffer.from(selectedImage.base64, 'base64'));
      const encrypted = encryptImage(plain, {
        messageId: metadata.id,
        from: String(from.id),
        to: String(to),
      });
      const stored = await uploadImage(
        encrypted.ciphertext,
        String(to),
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
    const payload = await encryptPayload(String(to), content);
    emitted = true;

    const accepted = await socket.timeout(10000).emitWithAck('MESSAGE', {
      id: metadata.id,
      to: String(to),
      payload,
      type: image ? 'IMAGE' : 'TEXT',
      ...(image ? { attachmentId: image.id } : {}),
    });

    if (!accepted?.success)
      throw new Error(
        typeof accepted?.error === 'string'
          ? accepted.error
          : 'The server did not accept this message',
      );

    return { ...content, createdAt: accepted.createdAt };
  } catch (error) {
    // A timed-out send may already be delivered: keep its image until TTL expiry.
    if (image && !emitted) await deleteUploadedImage(image.id).catch(() => {});
    throw error;
  }
}
