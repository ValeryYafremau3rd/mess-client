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

/**
 * Validate public-image metadata and its binding to a message. This does not verify the downloaded bytes or enforce the current time.
 *
 * @param image - Untrusted image metadata.
 * @param messageId - Message identifier the image must belong to.
 * @returns Whether the value has a supported public-image metadata shape.
 */
export function validPublicImage(
  image: any,
  messageId: string,
): image is PublicImageAttachment {
  const hasValidPublicImageMetadata =
    image?.public === true &&
    image.version === 1 &&
    /^[a-f\d]{24}$/i.test(image.id) &&
    image.messageId === messageId &&
    ['image/jpeg', 'image/png', 'image/webp'].includes(image.mediaType) &&
    Number.isInteger(image.bytes) &&
    image.bytes > 0 &&
    image.bytes <= MAX_IMAGE_BYTES &&
    Number.isFinite(Date.parse(image.expiresAt));

  return hasValidPublicImageMetadata;
}

/**
 * Encode the message and routing context as AES-GCM additional authenticated data.
 *
 * @param context - Message identifier, sender and target scope.
 * @returns UTF-8 bytes binding the image to its message, sender and target.
 */
const aad = (context: ImageContext) =>
  new TextEncoder().encode(
    JSON.stringify([
      'mess-image-v1',
      context.messageId,
      context.from,
      context.to,
    ]),
  );
/**
 * Inspect image signatures, byte size and dimensions before encryption or display.
 *
 * @param bytes - Unencrypted image bytes.
 * @returns The detected MIME type, width and height.
 * @throws When the image is unsupported, exceeds 1 MiB, or exceeds 4096 pixels on either axis.
 */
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
  const hasInvalidImageDimensions =
    !dimensions.width ||
    !dimensions.height ||
    dimensions.width > 4096 ||
    dimensions.height > 4096;

  if (hasInvalidImageDimensions) {
    throw new Error('Choose an image no larger than 4096 × 4096 pixels');
  }
  return { mediaType, width: dimensions.width, height: dimensions.height };
}

/**
 * Encrypt a validated image using a fresh AES-256-GCM key and nonce bound to its message context.
 *
 * @param bytes - Unencrypted image bytes.
 * @param context - Message and routing context authenticated with the ciphertext.
 * @returns Ciphertext, base64 key and nonce, and the detected MIME type.
 * @throws When image validation fails.
 */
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

/**
 * Validate private-image metadata and its message binding without decrypting it or checking the current time.
 *
 * @param image - Untrusted attachment metadata.
 * @param messageId - Message identifier the attachment must belong to.
 * @returns Whether the value has a supported encrypted-image metadata shape.
 */
export function validImageAttachment(
  image: any,
  messageId: string,
): image is ImageAttachment {
  const hasValidEncryptedImageMetadata =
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
    Number.isFinite(Date.parse(image.expiresAt));

  return hasValidEncryptedImageMetadata;
}

/**
 * Authenticate and decrypt an unexpired attachment, then validate the decrypted image.
 *
 * @param ciphertext - Downloaded ciphertext with the AES-GCM authentication tag.
 * @param image - Attachment metadata containing the key, nonce and expiry.
 * @param context - Expected message identifier, sender and target scope.
 * @returns The original image bytes.
 * @throws When metadata, expiry, byte count, key material, authentication or image content is invalid.
 */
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
