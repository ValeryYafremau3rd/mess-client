import { signalStorage } from './scoped-storage';
import { base64ToUint8, fromBase64, toBase64 } from './signal.utils';
import type {
  KeyPairType,
  PreKeyPairType,
  SignedPreKeyPairType,
} from '@privacyresearch/libsignal-protocol-typescript';

export const SignalStore = {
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

  async getLocalRegistrationId() {
    const id = await signalStorage.getItem('libsignal_registration_id');
    return id ? Number(id) : undefined;
  },

  async loadPreKey(keyId: string | number) {
    const json = await signalStorage.getItem(`prekey_${keyId}`);
    if (!json) return undefined;
    const data = JSON.parse(json);
    return {
      pubKey: fromBase64(data.pubKey),
      privKey: fromBase64(data.privKey),
    };
  },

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

  async loadSession(identifier: string) {
    const session = await signalStorage.getItem(`session_${identifier}`);
    return session ?? undefined;
  },

  async containsSession(addressStr: string) {
    try {
      const session = await signalStorage.getItem(`session_${addressStr}`);
      return session !== null;
    } catch (error) {
      console.error('Error checking session:', error);
      return false;
    }
  },

  async storeSession(identifier: string, record: string) {
    return await signalStorage.setItem(`session_${identifier}`, record);
  },

  async removePreKey(keyId: string | number) {
    return await signalStorage.removeItem(`prekey_${keyId}`);
  },

  async loadSignedPreKey(keyId: string | number) {
    const json = await signalStorage.getItem(`signed_prekey_${keyId}`);
    if (!json) return undefined;
    const data = JSON.parse(json);
    return {
      pubKey: fromBase64(data.pubKey),
      privKey: fromBase64(data.privKey),
    };
  },

  async removeSignedPreKey(keyId: string | number) {
    return await signalStorage.removeItem(`signed_prekey_${keyId}`);
  },

  async loadIdentityKey(identifier: string) {
    const stored = await signalStorage.getItem(
      `identity_key_${String(identifier).replace(/\.\d+$/, '')}`,
    );
    return stored ? fromBase64(stored) : undefined;
  },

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

  async isTrustedIdentity(identifier: string, identityKey: ArrayBuffer) {
    const existing = await this.loadIdentityKey(identifier);
    return !existing || toBase64(existing) === toBase64(identityKey);
  },
};
