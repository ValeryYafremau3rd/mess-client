import { Buffer } from 'buffer';

export const toBase64 = (buffer: ArrayBuffer) =>
  Buffer.from(new Uint8Array(buffer)).toString('base64');

export const fromBase64 = (text: string): ArrayBuffer =>
  Uint8Array.from(atob(text), (character) => character.charCodeAt(0)).buffer;

export const base64ToUint8 = (text: string) => new Uint8Array(fromBase64(text));

export const arrayBufferToBase64 = toBase64;
