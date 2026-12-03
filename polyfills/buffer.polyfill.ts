import { Buffer } from 'buffer';
import { getRandomValues } from 'expo-crypto';
import 'react-native-get-random-values';

globalThis.Buffer = Buffer;

/**
 * Generate cryptographically secure bytes through Expo for the Signal runtime compatibility shim.
 *
 * @param size - Number of random bytes to generate.
 * @returns A Buffer containing the requested number of random bytes.
 */
const randomBytes = (size: number) => {
  const bytes = getRandomValues(new Uint8Array(size));
  return Buffer.from(bytes);
};

const nodeCryptoMock = {
  randomBytes: randomBytes,
  default: {
    randomBytes: randomBytes,
  },
};

const runtime = globalThis as typeof globalThis & {
  nodeCrypto?: typeof nodeCryptoMock;
  crypto: Crypto & { randomBytes?: typeof randomBytes };
};
runtime.nodeCrypto = nodeCryptoMock;

try {
  if (!runtime.crypto || !runtime.crypto.randomBytes) {
    runtime.crypto = Object.assign(runtime.crypto || {}, nodeCryptoMock);
  }
} catch {
  /* Browsers may expose a read-only crypto object. */
}
