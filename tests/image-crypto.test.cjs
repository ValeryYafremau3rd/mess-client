const { test } = require('node:test');
const assert = require('node:assert/strict');
const { runtime } = require('./runtime.cjs');

test('images use independent AES-256-GCM keys and reject tampering, wrong context and expiry', () => {
  const app = runtime('1');
  const { encryptImage, decryptImage, inspectImage, MAX_IMAGE_BYTES } =
    app.load('api/files/image-crypto.ts');
  const { createDecipheriv } = require('node:crypto');
  const bytes = new Uint8Array(
    Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jS1sAAAAASUVORK5CYII=',
      'base64',
    ),
  );
  const context = { messageId: 'message-1', from: '1', to: '2' };
  const first = encryptImage(bytes, context);
  const second = encryptImage(bytes, context);
  assert.notEqual(first.key, second.key);
  assert.notEqual(first.nonce, second.nonce);
  const image = {
    version: 1,
    id: '0123456789abcdef01234567',
    messageId: context.messageId,
    key: first.key,
    nonce: first.nonce,
    mediaType: first.mediaType,
    bytes: bytes.length,
    expiresAt: new Date(Date.now() + 3600000).toISOString(),
  };
  assert.deepEqual(decryptImage(first.ciphertext, image, context), bytes);
  const decipher = createDecipheriv(
    'aes-256-gcm',
    Buffer.from(image.key, 'base64'),
    Buffer.from(image.nonce, 'base64'),
  );
  decipher.setAAD(
    Buffer.from(
      JSON.stringify([
        'mess-image-v1',
        context.messageId,
        context.from,
        context.to,
      ]),
    ),
  );
  decipher.setAuthTag(first.ciphertext.slice(-16));
  assert.deepEqual(
    Buffer.concat([
      decipher.update(first.ciphertext.slice(0, -16)),
      decipher.final(),
    ]),
    Buffer.from(bytes),
  );
  const damaged = first.ciphertext.slice();
  damaged[0] ^= 1;
  assert.throws(() => decryptImage(damaged, image, context));
  assert.throws(() =>
    decryptImage(first.ciphertext, { ...image, key: second.key }, context),
  );
  assert.throws(() =>
    decryptImage(first.ciphertext, image, { ...context, to: '3' }),
  );
  assert.throws(
    () =>
      decryptImage(
        first.ciphertext,
        { ...image, expiresAt: new Date(0).toISOString() },
        context,
      ),
    /expired/,
  );
  assert.throws(
    () => inspectImage(new Uint8Array(MAX_IMAGE_BYTES + 1)),
    /1 MB/,
  );
  assert.throws(
    () => inspectImage(new TextEncoder().encode('<svg/>')),
    /valid JPEG/,
  );
  const oversized = bytes.slice();
  new DataView(oversized.buffer).setUint32(16, 5000);
  assert.throws(() => inspectImage(oversized), /4096/);
});
