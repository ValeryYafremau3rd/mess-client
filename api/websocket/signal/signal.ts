import { loadSignal } from './crypto-runtime';
import { signalStorage } from './scoped-storage';
import { socket } from '../client';
import { SignalStore } from './store';
import { arrayBufferToBase64, fromBase64 } from './signal.utils';

async function generatePreKeys(startId = 1, count = 20) {
  const { KeyHelper } = await loadSignal();
  const publicPreKeys = [];
  startId = Math.max(
    startId,
    Number((await signalStorage.getItem('prekey_last_id')) || 0) + 1,
  );
  await signalStorage.setItem('prekey_last_id', String(startId + count - 1));
  for (let i = 0; i < count; i++) {
    const keyId = startId + i;
    const preKey = await KeyHelper.generatePreKey(keyId);

    await SignalStore.storePreKey(keyId, preKey);

    publicPreKeys.push({
      id: keyId,
      key: arrayBufferToBase64(preKey.keyPair.pubKey),
    });
  }
  return publicPreKeys;
}

export const replenishPreKeys = async function (
  userId: string | number,
  startId: number,
  count = 20,
) {
  try {
    const result = await socket.timeout(10000).emitWithAck('UPLOAD_PREKEYS', {
      userId,
      oneTimePreKeys: await generatePreKeys(startId + 1, count),
    });
    if (!result?.success) throw new Error('Prekey upload was not accepted');
    console.log('PreKeys uploaded successfully.');
  } catch (error) {
    console.error('Replenishment Error:', error);
  }
};

export const generateAndRegisterKeys = async function (
  userId: string | number,
  startId = 1,
  count = 20,
) {
  try {
    // Load browser crypto only when used, after Expo's server rendering.
    const { KeyHelper } = await loadSignal();
    let identityKeyPair;
    let registrationId;

    const existingId = await signalStorage.getItem('libsignal_registration_id');

    if (!existingId) {
      registrationId = KeyHelper.generateRegistrationId();
      identityKeyPair = await KeyHelper.generateIdentityKeyPair();

      const identityToStore = {
        pubKey: arrayBufferToBase64(identityKeyPair.pubKey),
        privKey: arrayBufferToBase64(identityKeyPair.privKey),
      };

      // .all
      await signalStorage.setItem(
        'libsignal_identity_key',
        JSON.stringify(identityToStore),
      );
      await signalStorage.setItem(
        'libsignal_registration_id',
        registrationId.toString(),
      );
    } else {
      registrationId = parseInt(existingId);
      const rawIdentity = await signalStorage.getItem('libsignal_identity_key');
      if (!rawIdentity) throw new Error('Local identity key is missing');
      const identity = JSON.parse(rawIdentity);
      identityKeyPair = {
        pubKey: fromBase64(identity.pubKey),
        privKey: fromBase64(identity.privKey),
      };
    }

    const signedKeyId =
      Number((await signalStorage.getItem('signed_prekey_last_id')) || 1) + 1;
    await signalStorage.setItem('signed_prekey_last_id', String(signedKeyId));
    const signedPreKey = await KeyHelper.generateSignedPreKey(
      identityKeyPair,
      signedKeyId,
    );

    await SignalStore.storeSignedPreKey(signedKeyId, signedPreKey);

    const publicBundle = {
      userId: userId,
      bundle: {
        registrationId: registrationId,
        identityKey: arrayBufferToBase64(identityKeyPair.pubKey),
        signedPreKey: {
          id: signedKeyId,
          key: arrayBufferToBase64(signedPreKey.keyPair.pubKey),
          signature: arrayBufferToBase64(signedPreKey.signature),
        },
        oneTimePreKeys: await generatePreKeys(startId, count),
      },
    };

    const result = await socket
      .timeout(10000)
      .emitWithAck('register_keys', publicBundle);
    if (!result?.success) throw new Error('Key registration was not accepted');
    console.log('Keys successfully registered');
  } catch (error) {
    console.error('Generation Error:', error);
  }
};

export async function decryptPayload(payload: any, remoteId: string | number) {
  const { SignalProtocolAddress, SessionCipher } = await loadSignal();
  const remoteAddress = new SignalProtocolAddress(String(remoteId), 1);
  if (payload?.type === 3) {
    // This library version omits await on its receiving-side trust check.
    const { PreKeyWhisperMessage } =
      await import('@privacyresearch/libsignal-protocol-protobuf-ts');
    const bytes = Uint8Array.from(payload.body, (character: string) =>
      character.charCodeAt(0),
    );
    const prekey = PreKeyWhisperMessage.decode(bytes.subarray(1));
    const identity = Uint8Array.from(prekey.identityKey).buffer;
    if (!(await SignalStore.isTrustedIdentity(String(remoteId), identity))) {
      throw new Error(
        'Contact identity key changed. Verify the contact before resetting trust.',
      );
    }
  }
  const sessionCipher = new SessionCipher(SignalStore, remoteAddress);
  const plaintext =
    payload?.type === 3
      ? await sessionCipher.decryptPreKeyWhisperMessage(payload.body, 'binary')
      : await sessionCipher.decryptWhisperMessage(payload.body, 'binary');

  const decoded = new TextDecoder().decode(new Uint8Array(plaintext));
  try {
    return JSON.parse(decoded);
  } catch {
    return decoded;
  }
}

export async function encryptPayload(recipientId: string | number, data: any) {
  const { SignalProtocolAddress, SessionCipher, SessionBuilder } =
    await loadSignal();
  const remoteAddress = new SignalProtocolAddress(String(recipientId), 1);
  const sessionCipher = new SessionCipher(SignalStore, remoteAddress);

  const hasSession = await SignalStore.containsSession(
    remoteAddress.toString(),
  );

  if (!hasSession) {
    console.log('Fetching bundle...');

    const res = await socket
      .timeout(10000)
      .emitWithAck('get_bundle', String(recipientId));
    if (res?.error || !res?.identityKey || !res?.signedPreKey) {
      throw new Error(
        res?.error || 'Recipient encryption keys are unavailable',
      );
    }

    const { registrationId, identityKey, signedPreKey, oneTimePreKey } = res;

    const preKeyBundle = {
      registrationId: Number(registrationId),
      identityKey: fromBase64(identityKey),
      signedPreKey: {
        keyId: Number(signedPreKey.id),
        publicKey: fromBase64(signedPreKey.key),
        signature: fromBase64(signedPreKey.signature),
      },
      ...(oneTimePreKey
        ? {
            preKey: {
              keyId: Number(oneTimePreKey.id),
              publicKey: fromBase64(oneTimePreKey.key),
            },
          }
        : {}),
    };

    const builder = new SessionBuilder(SignalStore, remoteAddress);
    await builder.processPreKey(preKeyBundle);
  }

  const plaintext = new TextEncoder().encode(JSON.stringify(data)).buffer;
  const ciphertext = await sessionCipher.encrypt(plaintext);

  return {
    ...ciphertext,
    registrationId: await SignalStore.getLocalRegistrationId(),
  };
}
