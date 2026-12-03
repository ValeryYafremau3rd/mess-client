const { test } = require('node:test');
const assert = require('node:assert/strict');
const { runtime } = require('./runtime.cjs');

test('send failures show the server rejection reason with a legacy fallback', async () => {
  let response = { success: false, error: 'Recipient unavailable' };
  const socket = {
    connected: true,
    timeout() {
      return this;
    },
    async emitWithAck() {
      return response;
    },
  };
  const app = runtime('1', socket, {
    './client': { socket },
    './signal/signal': {
      encryptPayload: async () => ({
        type: 3,
        body: 'ciphertext',
        registrationId: 1,
      }),
    },
    '@/api/files/image-crypto': {},
    '@/api/files/client': {},
  });
  const { sendMessage } = app.load('api/websocket/messages.ts');
  await assert.rejects(
    sendMessage({ id: '1' }, '2', 'hello'),
    /Recipient unavailable/,
  );
  response = { success: false };
  await assert.rejects(
    sendMessage({ id: '1' }, '2', 'hello'),
    /The server did not accept this message/,
  );
});

test('one-hour retention and unknown-sender conversations', () => {
  const app = runtime('1');
  const { MESSAGE_TTL_MS, retainMessages } = app.load(
    'api/websocket/message-retention.ts',
  );
  const { mergeConversations } = app.load('api/websocket/conversations.ts');
  const now = Date.now();
  assert.equal(MESSAGE_TTL_MS, 3600000);
  const recent = {
    id: 'new',
    from: '2',
    sender: { name: 'Incoming sender' },
    message: 'Hello',
    createdAt: new Date(now - 1000).toISOString(),
  };
  const expired = {
    id: 'old',
    createdAt: new Date(now - MESSAGE_TTL_MS).toISOString(),
  };
  const chats = { 2: [recent, expired], 3: [expired] };
  assert.deepEqual(retainMessages(chats, now), { 2: [recent] });
  const contacts = [{ id: 4, name: 'Saved contact' }];
  const rows = mergeConversations(contacts, chats, '1');
  assert.equal(rows[0].id, '2');
  assert.equal(rows[0].name, 'Incoming sender');
  assert.equal(rows[0].lastMessage, 'Hello');
  assert.equal(rows.length, 2);
  assert.equal(
    contacts.length,
    1,
    'incoming conversations do not alter saved contacts',
  );
});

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

test('receipts wait for persistence, duplicates do not decrypt twice, failures do not drop a batch', async () => {
  const handlers = new Map();
  const acknowledgements = [];
  const chats = {};
  let decryptions = 0;
  let releaseWrite;
  const pendingWrite = new Promise((resolve) => {
    releaseWrite = resolve;
  });
  const state = {
    chats,
    async addMessageToChat(peer, message) {
      await pendingWrite;
      if (!(chats[peer] || []).some((existing) => existing.id === message.id)) {
        chats[peer] = [...(chats[peer] || []), message];
      }
    },
  };
  const socket = {
    connected: true,
    on: (name, callback) => handlers.set(name, callback),
    timeout() {
      return this;
    },
    async emitWithAck(event, id) {
      acknowledgements.push(id);
      return { success: true };
    },
  };
  const app = runtime('2', socket, {
    '@/store/message.strore': {
      useMessageStore: {
        getState: () => state,
        persist: { hasHydrated: () => true },
      },
    },
    './signal/signal': {
      async decryptPayload(payload) {
        decryptions++;
        if (payload.fail) throw new Error('Unreadable ciphertext');
        return {
          id: payload.id,
          from: '1',
          to: '2',
          sender: { name: 'Sender' },
          message: 'Hello',
        };
      },
    },
  });
  app.load('api/websocket/listeners.ts').listen(socket);
  const envelope = {
    _id: 'delivery-1',
    id: 'm1',
    to: '2',
    from: '1',
    createdAt: new Date().toISOString(),
    payload: { id: 'm1' },
  };
  handlers.get('MESSAGE')(envelope);
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(acknowledgements, []);
  releaseWrite();
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(acknowledgements, ['delivery-1']);
  handlers.get('MESSAGE')(envelope);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(decryptions, 1);
  assert.equal(chats['1'].length, 1);
  handlers.get('PENDING_MESSAGES')([
    { ...envelope, _id: 'bad', id: 'bad', payload: { fail: true } },
    { ...envelope, _id: 'delivery-2', id: 'm2', payload: { id: 'm2' } },
  ]);
  await new Promise((resolve) => setImmediate(resolve));
  assert.ok(!acknowledgements.includes('bad'));
  assert.ok(acknowledgements.includes('delivery-2'));
});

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

test('public channel posts deduplicate, expire, and clear on channel deletion', () => {
  const app = runtime('1');
  const { queryClient } = app.load('api/query-client.ts');
  const { cacheChannelPost, pruneChannelPosts, removeChannel } = app.load(
    'api/websocket/channels.ts',
  );
  const key = ['channel-posts', '1', 42];
  try {
    queryClient.setQueryData(key, {
      pages: [{ items: [], nextCursor: null }],
      pageParams: [null],
    });
    queryClient.setQueryData(['channel', '1', 42], { id: '1' });
    const post = {
      channelId: '1',
      id: 'post-1',
      message: 'Public text',
      expiresAt: new Date(Date.now() + 1000).toISOString(),
    };
    cacheChannelPost(post);
    cacheChannelPost(post);
    assert.equal(queryClient.getQueryData(key).pages[0].items.length, 1);
    pruneChannelPosts(Date.now() + 2000);
    assert.equal(queryClient.getQueryData(key).pages[0].items.length, 0);
    cacheChannelPost({
      ...post,
      id: 'expired',
      expiresAt: new Date(0).toISOString(),
    });
    assert.equal(queryClient.getQueryData(key).pages[0].items.length, 0);
    removeChannel('1');
    assert.equal(queryClient.getQueryData(key), undefined);
    assert.equal(queryClient.getQueryData(['channel', '1', 42]), null);
  } finally {
    queryClient.clear();
  }
});
