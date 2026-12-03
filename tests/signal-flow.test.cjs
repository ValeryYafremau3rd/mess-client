const { test } = require('node:test');
const assert = require('node:assert/strict');
const { runtime } = require('./runtime.cjs');

test('real Signal encryption, reply, exhausted prekeys and identity pinning', async () => {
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
        if (event === 'UPLOAD_PREKEYS') {
          bundles
            .get(String(data.userId))
            .oneTimePreKeys.push(...data.oneTimePreKeys);
          return { success: true };
        }
        if (event === 'get_bundle') {
          const bundle = bundles.get(String(data));
          return {
            ...bundle,
            oneTimePreKey: bundle.oneTimePreKeys.pop() || null,
          };
        }
        throw new Error('Unexpected event: ' + event);
      },
    };
    const app = runtime(id, socket);
    return { ...app, signal: app.load('api/websocket/signal/signal.ts') };
  }
  const alice = device('1');
  const bob = device('2');
  await alice.signal.generateAndRegisterKeys('1', 1, 2);
  await bob.signal.generateAndRegisterKeys('2', 1, 2);
  assert.equal(bundles.size, 2);
  const encrypted = await alice.signal.encryptPayload('2', {
    id: 'm1',
    from: '1',
    to: '2',
    message: 'secret',
  });
  assert.equal(encrypted.type, 3);
  assert.ok(!encrypted.body.includes('secret'));
  assert.equal(
    (await bob.signal.decryptPayload(encrypted, '1')).message,
    'secret',
  );
  const reply = await bob.signal.encryptPayload('1', {
    id: 'm2',
    from: '2',
    to: '1',
    message: 'reply',
  });
  assert.equal(
    (await alice.signal.decryptPayload(reply, '2')).message,
    'reply',
  );
  const next = await alice.signal.encryptPayload('2', {
    id: 'm3',
    from: '1',
    message: 'authenticated content',
  });
  const last = next.body.length - 1;
  const damaged = {
    ...next,
    body:
      next.body.slice(0, last) +
      String.fromCharCode(next.body.charCodeAt(last) ^ 1),
  };
  await assert.rejects(() => bob.signal.decryptPayload(damaged, '1'));
  assert.equal(
    (await bob.signal.decryptPayload(next, '1')).message,
    'authenticated content',
  );
  const bobStore = bob.load('api/websocket/signal/store.ts').SignalStore;
  const aliceIdentity = await alice
    .load('api/websocket/signal/store.ts')
    .SignalStore.getIdentityKeyPair();
  assert.equal(
    await bobStore.isTrustedIdentity('1', aliceIdentity.pubKey),
    true,
  );
  const changedKey = new Uint8Array(aliceIdentity.pubKey.slice(0));
  changedKey[1] ^= 1;
  assert.equal(await bobStore.isTrustedIdentity('1', changedKey.buffer), false);
  await assert.rejects(
    () => bobStore.saveIdentity('1.1', changedKey.buffer),
    /identity key changed/,
  );

  bundles.get('2').oneTimePreKeys = [];
  const charlie = device('3');
  await charlie.signal.generateAndRegisterKeys('3', 1, 2);
  const withoutOneTimeKey = await charlie.signal.encryptPayload('2', {
    from: '3',
    message: 'fallback',
  });
  assert.equal(
    (await bob.signal.decryptPayload(withoutOneTimeKey, '3')).message,
    'fallback',
  );
  await bob.signal.replenishPreKeys('2', 2, 2);
  assert.deepEqual(
    bundles.get('2').oneTimePreKeys.map((key) => key.id),
    [3, 4],
  );
  await bob.signal.replenishPreKeys('2', 4, 2);
  assert.deepEqual(
    bundles.get('2').oneTimePreKeys.map((key) => key.id),
    [3, 4, 5, 6],
  );

  const impostor = device('1');
  await impostor.signal.generateAndRegisterKeys('1', 1, 2);
  const forgedIdentity = await impostor.signal.encryptPayload('2', {
    from: '1',
    message: 'impostor',
  });
  await assert.rejects(
    () => bob.signal.decryptPayload(forgedIdentity, '1'),
    /identity key changed/,
  );
});
