const { test } = require('node:test');
const assert = require('node:assert/strict');
const { webcrypto } = require('node:crypto');
const { runtime } = require('./runtime.cjs');

test('Signal works when the runtime has secure randomness without SubtleCrypto', async () => {
  globalThis.self = globalThis; // React Native setupGlobals provides this alias.
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: { getRandomValues: (array) => webcrypto.getRandomValues(array) },
  });
  const bundles = new Map();
  function device(id) {
    const socket = {
      timeout() {
        return this;
      },
      async emitWithAck(event, data) {
        if (event === 'register_keys') {
          bundles.set(String(data.userId), data.bundle);
          return { success: true };
        }
        if (event === 'get_bundle') {
          const bundle = bundles.get(String(data));
          return { ...bundle, oneTimePreKey: bundle.oneTimePreKeys.pop() };
        }
        throw new Error(event);
      },
    };
    const app = runtime(id, socket);
    return app.load('api/websocket/signal/signal.ts');
  }
  const alice = device('1'),
    bob = device('2');
  await alice.generateAndRegisterKeys('1', 1, 2);
  await bob.generateAndRegisterKeys('2', 1, 2);
  assert.equal(bundles.size, 2);
  const encrypted = await alice.encryptPayload('2', {
    message: 'Native Signal round trip',
  });
  assert.equal(
    (await bob.decryptPayload(encrypted, '1')).message,
    'Native Signal round trip',
  );
  const reply = await bob.encryptPayload('1', { message: 'Reply' });
  assert.equal((await alice.decryptPayload(reply, '2')).message, 'Reply');
});
