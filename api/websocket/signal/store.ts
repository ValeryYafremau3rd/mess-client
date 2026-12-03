import { signalStorage } from './scoped-storage';
import { base64ToUint8, fromBase64, toBase64 } from './signal.utils';
import type {
  KeyPairType,
  PreKeyPairType,
  SignedPreKeyPairType,
} from '@privacyresearch/libsignal-protocol-typescript';

export const SignalStore = {
  /**
   * Load the current account public/private identity key pair.
   *
   * @returns The identity key pair, or undefined if not initialized.
   */
  async getIdentityKeyPair() {
    let json = await signalStorage.getItem('libsignal_identity_key');
    if (!json) return undefined;

    const keyPair = JSON.parse(json);
    const pubBytes = base64ToUint8(keyPair.pubKey);
    const privBytes = base64ToUint8(keyPair.privKey);

    return {
      pubKey: pubBytes.buffer,
      privKey: privBytes.buffer,
    };
  },

  /**
   * Load the current account Signal registration number.
   *
   * @returns The numeric registration ID, or undefined if missing.
   */
  async getLocalRegistrationId() {
    const id = await signalStorage.getItem('libsignal_registration_id');
    return id ? Number(id) : undefined;
  },

  /**
   * Load a private one-time prekey pair.
   *
   * @param keyId - One-time prekey identifier.
   * @returns The decoded key pair, or undefined if missing.
   */
  async loadPreKey(keyId: string | number) {
    const json = await signalStorage.getItem(`prekey_${keyId}`);
    if (!json) return undefined;
    const data = JSON.parse(json);
    return {
      pubKey: fromBase64(data.pubKey),
      privKey: fromBase64(data.privKey),
    };
  },

  /**
   * Serialize and persist a private one-time prekey pair.
   *
   * @param keyId - One-time prekey identifier.
   * @param keyPair - Raw key pair or generated prekey wrapper.
   * @returns A promise that resolves after the operation completes.
   */
  async storePreKey(
    keyId: string | number,
    keyPair: KeyPairType | PreKeyPairType,
  ) {
    const pair = 'keyPair' in keyPair ? keyPair.keyPair : keyPair;
    const data = {
      keyId,
      pubKey: toBase64(pair.pubKey),
      privKey: toBase64(pair.privKey),
    };
    return await signalStorage.setItem(`prekey_${keyId}`, JSON.stringify(data));
  },

  /**
   * Serialize and persist a private signed-prekey pair.
   *
   * @param keyId - Signed prekey identifier.
   * @param keyPair - Raw key pair or generated signed-prekey wrapper.
   * @returns A promise that resolves after the operation completes.
   */
  async storeSignedPreKey(
    keyId: string | number,
    keyPair: KeyPairType | SignedPreKeyPairType,
  ) {
    const pair = 'keyPair' in keyPair ? keyPair.keyPair : keyPair;
    const data = {
      keyId,
      pubKey: toBase64(pair.pubKey),
      privKey: toBase64(pair.privKey),
    };
    return await signalStorage.setItem(
      `signed_prekey_${keyId}`,
      JSON.stringify(data),
    );
  },

  /**
   * Load serialized Signal session state for a remote device.
   *
   * @param identifier - Signal address including its device suffix.
   * @returns The session record, or undefined if missing.
   */
  async loadSession(identifier: string) {
    const session = await signalStorage.getItem(`session_${identifier}`);
    return session ?? undefined;
  },

  /**
   * Check for locally persisted Signal session state; treat storage failures as no session.
   *
   * @param addressStr - Serialized remote Signal address.
   * @returns Whether the session exists.
   */
  async containsSession(addressStr: string) {
    try {
      const session = await signalStorage.getItem(`session_${addressStr}`);
      return session !== null;
    } catch (error) {
      console.error('Error checking session:', error);
      return false;
    }
  },

  /**
   * Persist updated Signal session state after a protocol operation.
   *
   * @param identifier - Signal address including its device suffix.
   * @param record - Serialized Signal session record.
   * @returns A promise that resolves after the operation completes.
   */
  async storeSession(identifier: string, record: string) {
    return await signalStorage.setItem(`session_${identifier}`, record);
  },

  /**
   * Delete a consumed one-time prekey pair from local storage.
   *
   * @param keyId - One-time prekey identifier.
   * @returns A promise that resolves after the operation completes.
   */
  async removePreKey(keyId: string | number) {
    return await signalStorage.removeItem(`prekey_${keyId}`);
  },

  /**
   * Load a private signed-prekey pair.
   *
   * @param keyId - Signed prekey identifier.
   * @returns The decoded key pair, or undefined if missing.
   */
  async loadSignedPreKey(keyId: string | number) {
    const json = await signalStorage.getItem(`signed_prekey_${keyId}`);
    if (!json) return undefined;
    const data = JSON.parse(json);
    return {
      pubKey: fromBase64(data.pubKey),
      privKey: fromBase64(data.privKey),
    };
  },

  /**
   * Delete a private signed-prekey pair.
   *
   * @param keyId - Signed prekey identifier.
   * @returns A promise that resolves after the operation completes.
   */
  async removeSignedPreKey(keyId: string | number) {
    return await signalStorage.removeItem(`signed_prekey_${keyId}`);
  },

  /**
   * Load a pinned remote identity, normalizing device suffixes to the account scope.
   *
   * @param identifier - Remote account or Signal device address.
   * @returns The pinned public identity key, or undefined.
   */
  async loadIdentityKey(identifier: string) {
    const stored = await signalStorage.getItem(
      `identity_key_${String(identifier).replace(/\.\d+$/, '')}`,
    );
    return stored ? fromBase64(stored) : undefined;
  },

  /**
   * Pin the first remote identity and refuse silent replacement of an existing identity.
   *
   * @param identifier - Remote account or Signal device address.
   * @param key - Public identity key to pin.
   * @returns Whether an identity was already pinned before this call.
   * @throws When a different identity is already pinned for the remote account.
   */
  async saveIdentity(identifier: string, key: ArrayBuffer) {
    const existing = await this.loadIdentityKey(identifier);
    if (existing && toBase64(existing) !== toBase64(key)) {
      throw new Error(
        'Contact identity key changed. Verify the contact before resetting trust.',
      );
    }
    await signalStorage.setItem(
      `identity_key_${String(identifier).replace(/\.\d+$/, '')}`,
      toBase64(key),
    );
    return Boolean(existing);
  },

  /**
   * Trust a first-seen identity or require byte equality with the previously pinned identity.
   *
   * @param identifier - Remote account or Signal device address.
   * @param identityKey - Remote public identity key being checked.
   * @returns Whether the identity is trusted under the current local pin.
   */
  async isTrustedIdentity(identifier: string, identityKey: ArrayBuffer) {
    const existing = await this.loadIdentityKey(identifier);
    return !existing || toBase64(existing) === toBase64(identityKey);
  },
};
