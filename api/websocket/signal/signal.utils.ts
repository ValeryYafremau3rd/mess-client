import { Buffer } from 'buffer';

/**
 * Encode an ArrayBuffer without changing its bytes.
 *
 * @param buffer - Binary data to encode.
 * @returns The base64 representation.
 */
export const toBase64 = (buffer: ArrayBuffer) =>
  Buffer.from(new Uint8Array(buffer)).toString('base64');

/**
 * Decode base64 into a standalone ArrayBuffer.
 *
 * @param text - Base64-encoded input.
 * @returns The decoded binary data.
 */
export const fromBase64 = (text: string): ArrayBuffer =>
  Uint8Array.from(atob(text), (character) => character.charCodeAt(0)).buffer;

/**
 * Decode base64 into a byte array.
 *
 * @param text - Base64-encoded input.
 * @returns The decoded bytes.
 */
export const base64ToUint8 = (text: string) => new Uint8Array(fromBase64(text));

/**
 * Encode an ArrayBuffer using the same byte-preserving implementation as toBase64.
 *
 * @param buffer - Binary data to encode.
 * @returns The base64 representation.
 * @see toBase64
 */
export const arrayBufferToBase64 = toBase64;
