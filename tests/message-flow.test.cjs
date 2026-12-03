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
