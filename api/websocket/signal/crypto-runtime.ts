import { getRandomBytes, getRandomValues } from 'expo-crypto';

let signalModule: Promise<
  typeof import('@privacyresearch/libsignal-protocol-typescript')
>;

/**
 * Load and cache the Signal library after configuring cryptography for the current runtime.
 *
 * @returns A shared promise for the initialized Signal module.
 */
export function loadSignal() {
  signalModule ??= initializeSignal();
  return signalModule;
}

/**
 * Initialize Signal with browser WebCrypto or the bundled SubtleCrypto fallback seeded by Expo secure randomness.
 *
 * @returns The initialized Signal module.
 */
async function initializeSignal() {
  const signal = await import('@privacyresearch/libsignal-protocol-typescript');
  if (!globalThis.crypto?.subtle) {
    // Hermes has secure randomness but no browser SubtleCrypto. Use the
    // protocol library's bundled implementation, seeded with Expo's native CSPRNG.
    const { default: fallback } =
      await import('@privacyresearch/libsignal-protocol-typescript/lib/msrcrypto');
    fallback.initPrng(Array.from(getRandomBytes(48)));
    fallback.useWebWorkers(false);
    signal.setWebCrypto({ subtle: fallback.subtle, getRandomValues } as Crypto);
  }
  return signal;
}
