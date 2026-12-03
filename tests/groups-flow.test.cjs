const { test } = require('node:test');
const assert = require('node:assert/strict');
const { runtime } = require('./runtime.cjs');

test('group send identifies encryption failures and preserves server rejection reasons', async () => {
  let encryptFailure = true;
  let sends = 0;
  const socket = {
    connected: true,
    timeout() {
      return this;
    },
    async emitWithAck() {
      sends++;
      return { success: false, error: 'Refresh group membership' };
    },
  };
  const app = runtime('1', socket, {
    './websocket/client': { socket },
    './rest/client': {
      get: async () => ({
        data: {
          id: '10',
          version: 1,
          ticket: 'grant',
          members: [
            { id: '1', name: 'Alice' },
            { id: '2', name: 'Bob' },
          ],
        },
      }),
    },
    './websocket/signal/signal': {
      encryptPayload: async () => {
        if (encryptFailure)
          throw new Error('Recipient has not registered encryption keys');
        return { type: 3, body: 'ciphertext', registrationId: 1 };
      },
    },
    './websocket/listeners': {},
    './files/image-crypto': {},
    './files/client': {},
    '@/store/message.strore': { useMessageStore: { getState: () => ({}) } },
  });
  const { sendGroupMessage } = app.load('api/groups.ts');
  await assert.rejects(
    sendGroupMessage('10', 'Hello'),
    /Cannot encrypt for Bob: Recipient has not registered encryption keys/,
  );
  assert.equal(sends, 0, 'never send a partial recipient set');
  encryptFailure = false;
  await assert.rejects(
    sendGroupMessage('10', 'Hello'),
    /Refresh group membership/,
  );
});

test('group text and images use Signal sessions, bind group context and stay out of contacts', async () => {
  const bundles = new Map();
  const sent = [];
  const uploads = [];
  const members = [
    { id: '1', name: 'Alice' },
    { id: '2', name: 'Bob' },
    { id: '3', name: 'Carol' },
  ];
  let version = 2;
  const createdAt = new Date().toISOString(),
    expiresAt = new Date(Date.now() + 3600000).toISOString();
  function device(id) {
    const handlers = new Map(),
      chats = {},
      acknowledgements = [];
    const state = {
      chats,
      async addMessageToChat(key, message) {
        if (!(chats[key] || []).some((row) => row.id === message.id))
          chats[key] = [...(chats[key] || []), message];
      },
    };
    const socket = {
      connected: true,
      on: (event, handler) => handlers.set(event, handler),
      timeout() {
        return this;
      },
      async emitWithAck(event, body) {
        if (event === 'register_keys') {
          bundles.set(String(body.userId), body.bundle);
          return { success: true };
        }
        if (event === 'get_bundle') {
          const bundle = bundles.get(String(body));
          return {
            ...bundle,
            oneTimePreKey: bundle.oneTimePreKeys.pop() || null,
          };
        }
        if (event === 'GROUP_SEND') {
          sent.push(body);
          return { success: true, createdAt, expiresAt };
        }
        if (event === 'ACK_MESSAGE') {
          acknowledgements.push(body);
          return { success: true };
        }
        throw new Error('Unexpected event: ' + event);
      },
    };
    const app = runtime(id, socket, {
      './websocket/client': { socket },
      './rest/client': {
        get: async () => ({
          data: { id: '10', version, members, ticket: 'signed-grant' },
        }),
      },
      './files/client': {
        async uploadGroupImage(bytes, groupId, ticket, messageId, mediaType) {
          uploads.push({ bytes, groupId, ticket });
          return {
            id: '0123456789abcdef01234567',
            messageId,
            mediaType,
            bytes: bytes.length - 16,
            expiresAt,
          };
        },
        deleteUploadedImage: async () => {},
      },
      '@/store/message.strore': {
        useMessageStore: {
          getState: () => state,
          persist: { hasHydrated: () => true },
        },
      },
    });
    const signal = app.load('api/websocket/signal/signal.ts');
    const listeners = app.load('api/websocket/listeners.ts');
    listeners.listen(socket);
    return { ...app, signal, socket, chats, acknowledgements, listeners };
  }
  const alice = device('1'),
    bob = device('2'),
    carol = device('3'),
    outsider = device('4');
  for (const user of [alice, bob, carol, outsider])
    await user.signal.generateAndRegisterKeys(
      user === alice ? '1' : user === bob ? '2' : user === carol ? '3' : '4',
      1,
      2,
    );
  await alice.load('api/groups.ts').sendGroupMessage('10', 'Group secret');
  assert.equal(sent.length, 1);
  const message = sent[0];
  assert.deepEqual(
    message.copies.map((copy) => copy.to),
    ['2', '3'],
  );
  assert.ok(!JSON.stringify(message).includes('Group secret'));
  assert.notEqual(
    message.copies[0].payload.body,
    message.copies[1].payload.body,
  );
  for (const [recipient, to] of [
    [bob, '2'],
    [carol, '3'],
  ]) {
    const envelope = {
      _id: 'delivery',
      id: message.id,
      groupId: '10',
      version: 2,
      from: '1',
      to,
      payload: message.copies.find((copy) => copy.to === to).payload,
      createdAt,
      expiresAt,
    };
    await recipient.listeners.receiveGroupHistory(recipient.socket, [
      envelope,
      envelope,
    ]);
    assert.equal(recipient.chats['group:10'].length, 1);
    assert.equal(recipient.chats['group:10'][0].message, 'Group secret');
    assert.deepEqual(recipient.acknowledgements, []);
    const { mergeConversations } = recipient.load(
      'api/websocket/conversations.ts',
    );
    assert.deepEqual(mergeConversations([], recipient.chats, to), []);
  }
  assert.equal(alice.chats['group:10'][0].message, 'Group secret');
  await assert.rejects(() =>
    outsider.signal.decryptPayload(message.copies[0].payload, '1'),
  );
  const base64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jS1sAAAAASUVORK5CYII=';
  await alice
    .load('api/groups.ts')
    .sendGroupMessage('10', '', { base64, uri: 'test', width: 1, height: 1 });
  assert.equal(uploads.length, 1);
  const imageMessage = sent[1];
  assert.equal(imageMessage.attachmentId, '0123456789abcdef01234567');
  const ownImage = alice.chats['group:10'][1].image;
  assert.ok(!JSON.stringify(imageMessage).includes(ownImage.key));
  for (const [recipient, to] of [
    [bob, '2'],
    [carol, '3'],
  ]) {
    await recipient.listeners.receiveGroupHistory(recipient.socket, [
      {
        _id: 'image-delivery',
        id: imageMessage.id,
        groupId: '10',
        version: 2,
        from: '1',
        to,
        type: 'IMAGE',
        attachmentId: imageMessage.attachmentId,
        payload: imageMessage.copies.find((copy) => copy.to === to).payload,
        createdAt,
        expiresAt,
      },
    ]);
    const image = recipient.chats['group:10'][1].image;
    assert.equal(image.key, ownImage.key);
    const { decryptImage } = recipient.load('api/files/image-crypto.ts');
    assert.deepEqual(
      Buffer.from(
        decryptImage(uploads[0].bytes, image, {
          messageId: imageMessage.id,
          from: '1',
          to: 'group:10',
        }),
      ),
      Buffer.from(base64, 'base64'),
    );
    assert.throws(() =>
      decryptImage(uploads[0].bytes, image, {
        messageId: imageMessage.id,
        from: '1',
        to: 'group:11',
      }),
    );
  }
  const badPayload = await alice.signal.encryptPayload('2', {
    id: 'wrong-context',
    groupId: '11',
    version: 2,
    from: '1',
    to: '2',
    message: 'Wrong group',
  });
  await bob.listeners.receiveGroupHistory(bob.socket, [
    {
      _id: 'bad',
      id: 'wrong-context',
      groupId: '10',
      version: 2,
      from: '1',
      to: '2',
      payload: badPayload,
      createdAt,
      expiresAt,
    },
  ]);
  assert.equal(bob.chats['group:10'].length, 2);
  members.splice(2, 1);
  version++;
  await alice
    .load('api/groups.ts')
    .sendGroupMessage('10', 'After member removal');
  assert.equal(sent.at(-1).version, 3);
  assert.deepEqual(
    sent.at(-1).copies.map((copy) => copy.to),
    ['2'],
  );
});

test('channel images upload public bytes and publish only their attachment id', async () => {
  let uploaded, published;
  const socket = {
    connected: true,
    timeout() {
      return this;
    },
    async emitWithAck(event, body) {
      assert.equal(event, 'CHANNEL_PUBLISH');
      published = body;
      return { success: true, post: { id: body.id } };
    },
  };
  const app = runtime('1', socket, {
    './websocket/client': { socket },
    './websocket/channels': {
      syncChannelRooms: async () => ({ ticket: 'owner-grant' }),
    },
    './files/client': {
      uploadChannelImage: async (
        bytes,
        channelId,
        ticket,
        messageId,
        mediaType,
      ) => {
        uploaded = { bytes, channelId, ticket, messageId, mediaType };
        return { id: '0123456789abcdef01234567' };
      },
    },
  });
  const base64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jS1sAAAAASUVORK5CYII=';
  await app
    .load('api/channels.ts')
    .publishChannelPost('9', { id: 'post-id', message: '' }, { base64 });
  assert.deepEqual(Buffer.from(uploaded.bytes), Buffer.from(base64, 'base64'));
  assert.equal(uploaded.ticket, 'owner-grant');
  assert.equal(uploaded.mediaType, 'image/png');
  assert.deepEqual(published, {
    channelId: '9',
    id: 'post-id',
    message: '',
    attachmentId: '0123456789abcdef01234567',
  });
});
