import { gcm } from '@noble/ciphers/aes.js';
import { getRandomBytes } from 'expo-crypto';
import { imageSize } from 'image-size';
import { Buffer } from 'buffer';

export const MAX_IMAGE_BYTES = 1024 * 1024;
export type ImageContext = { messageId: string; from: string; to: string };
export type ImageAttachment = {
  public?: false;
  version: 1;
  id: string;
  messageId: string;
  key: string;
  nonce: string;
  mediaType: string;
  bytes: number;
  expiresAt: string;
};
export type PublicImageAttachment = Omit<
  ImageAttachment,
  'key' | 'nonce' | 'public'
> & { public: true };
export type MessageImage = ImageAttachment | PublicImageAttachment;

export function validPublicImage(
  image: any,
  messageId: string,
): image is PublicImageAttachment {
  return (
    image?.public === true &&
    image.version === 1 &&
    /^[a-f\d]{24}$/i.test(image.id) &&
    image.messageId === messageId &&
    ['image/jpeg', 'image/png', 'image/webp'].includes(image.mediaType) &&
    Number.isInteger(image.bytes) &&
    image.bytes > 0 &&
    image.bytes <= MAX_IMAGE_BYTES &&
    Number.isFinite(Date.parse(image.expiresAt))
  );
}

const aad = (context: ImageContext) =>
  new TextEncoder().encode(
    JSON.stringify([
      'mess-image-v1',
      context.messageId,
      context.from,
      context.to,
    ]),
  );
export function inspectImage(bytes: Uint8Array) {
  if (!bytes.length || bytes.length > MAX_IMAGE_BYTES)
    throw new Error('Choose an image up to 1 MB');
  let dimensions;
  try {
    dimensions = imageSize(bytes);
  } catch {
    throw new Error('Choose a valid JPEG, PNG or WebP image');
  }
  const mediaType = (
    { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' } as Record<
      string,
      string
    >
  )[dimensions.type || ''];
  if (!mediaType)
    throw new Error('Only JPEG, PNG and WebP images are supported');
  if (
    !dimensions.width ||
    !dimensions.height ||
    dimensions.width > 4096 ||
    dimensions.height > 4096
  ) {
    throw new Error('Choose an image no larger than 4096 × 4096 pixels');
  }
  return { mediaType, width: dimensions.width, height: dimensions.height };
}

export function encryptImage(bytes: Uint8Array, context: ImageContext) {
  const { mediaType } = inspectImage(bytes);
  const key = getRandomBytes(32);
  const nonce = getRandomBytes(12);
  return {
    ciphertext: gcm(key, nonce, aad(context)).encrypt(bytes),
    key: Buffer.from(key).toString('base64'),
    nonce: Buffer.from(nonce).toString('base64'),
    mediaType,
  };
}

export function validImageAttachment(
  image: any,
  messageId: string,
): image is ImageAttachment {
  return (
    image?.public !== true &&
    image?.version === 1 &&
    /^[a-f\d]{24}$/i.test(image.id) &&
    image.messageId === messageId &&
    typeof image.key === 'string' &&
    image.key.length === 44 &&
    typeof image.nonce === 'string' &&
    image.nonce.length === 16 &&
    ['image/jpeg', 'image/png', 'image/webp'].includes(image.mediaType) &&
    Number.isInteger(image.bytes) &&
    image.bytes > 0 &&
    image.bytes <= MAX_IMAGE_BYTES &&
    Number.isFinite(Date.parse(image.expiresAt))
  );
}

export function decryptImage(
  ciphertext: Uint8Array,
  image: ImageAttachment,
  context: ImageContext,
) {
  if (
    !validImageAttachment(image, context.messageId) ||
    Date.parse(image.expiresAt) <= Date.now()
  ) {
    throw new Error('Image expired or invalid');
  }
  if (ciphertext.length !== image.bytes + 16)
    throw new Error('Invalid encrypted image size');
  const key = new Uint8Array(Buffer.from(image.key, 'base64'));
  const nonce = new Uint8Array(Buffer.from(image.nonce, 'base64'));
  if (key.length !== 32 || nonce.length !== 12)
    throw new Error('Invalid image key');
  const plain = gcm(key, nonce, aad(context)).decrypt(ciphertext);
  if (inspectImage(plain).mediaType !== image.mediaType)
    throw new Error('Image type mismatch');
  return plain;
}
