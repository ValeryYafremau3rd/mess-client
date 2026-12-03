const { test } = require('node:test');
const assert = require('node:assert/strict');
const { runtime } = require('./runtime.cjs');

async function setup() {
  const app = runtime('local-deletion');
  const { useMessageStore: store } = app.load('store/message.strore.ts');
  await store.persist.rehydrate();
  return { app, store };
}

test('local deletion removes text and image content, persists and blocks redelivery', async () => {
  const { app, store } = await setup();
  const message = {
    id: 'deleted',
    localTimestamp: Date.now(),
    message: 'private',
    image: { id: 'photo' },
  };
  await store.getState().addMessageToChat('contact', message);
  await store
    .getState()
    .addMessageToChat('group:1', { id: 'keep', localTimestamp: Date.now() });
  await store.getState().deleteMessage(message.id);
  assert.equal(store.getState().chats.contact, undefined);
  assert.equal(store.getState().chats['group:1'][0].id, 'keep');
  const persisted = app.values.get('chat-storage');
  assert.ok(!persisted.includes('private'));
  assert.ok(!persisted.includes('photo'));
  store.setState({ chats: {}, deletedMessages: {} });
  await app.storage.setItem('chat-storage', persisted);
  await store.persist.rehydrate();
  await store.getState().addMessageToChat('contact', message);
  assert.equal(store.getState().chats.contact, undefined);
  assert.ok(store.getState().deletedMessages.deleted > Date.now());
});

test('deletion markers support public posts and are cleared with account data', async () => {
  const { store } = await setup();
  await store.getState().deleteMessage('channel-post');
  assert.ok(store.getState().deletedMessages['channel-post'] > Date.now());
  store.getState().deleteAll();
  assert.deepEqual(store.getState().deletedMessages, {});
});

test('hydration accepts older storage and discards expired deletion markers', async () => {
  const { app, store } = await setup();
  await app.storage.setItem(
    'chat-storage',
    JSON.stringify({ state: { chats: {} }, version: 0 }),
  );
  await store.persist.rehydrate();
  assert.deepEqual(store.getState().deletedMessages, {});
  await app.storage.setItem(
    'chat-storage',
    JSON.stringify({
      state: {
        chats: {},
        deletedMessages: {
          expired: Date.now() - 1,
          active: Date.now() + 60000,
        },
      },
      version: 0,
    }),
  );
  await store.persist.rehydrate();
  assert.equal(store.getState().deletedMessages.expired, undefined);
  assert.ok(store.getState().deletedMessages.active > Date.now());
});

test('clear all history persists, empties public caches and rejects old deliveries while accepting new messages', async () => {
  const { app, store } = await setup();
  const { queryClient } = app.load('api/query-client.ts');
  const { clearLocalHistory } = app.load('api/local-history.ts');
  const createdAt = new Date(Date.now() - 1000).toISOString();
  await store.getState().addMessageToChat('contact', {
    id: 'private',
    createdAt,
    message: 'secret',
  });
  await store
    .getState()
    .addMessageToChat('group:1', { id: 'group', createdAt });
  queryClient.setQueryData(['channel-posts', '1'], {
    pages: [{ items: [{ id: 'public', createdAt }], nextCursor: 'older' }],
    pageParams: [null],
  });
  await clearLocalHistory();
  assert.deepEqual(store.getState().chats, {});
  assert.deepEqual(
    queryClient.getQueryData(['channel-posts', '1']).pages[0].items,
    [],
  );
  assert.ok(store.getState().deletedMessages.public > Date.now());
  const persisted = app.values.get('chat-storage');
  assert.ok(!persisted.includes('secret'));
  store.setState({ chats: {}, deletedMessages: {}, clearedBefore: 0 });
  await app.storage.setItem('chat-storage', persisted);
  await store.persist.rehydrate();
  await store
    .getState()
    .addMessageToChat('contact', { id: 'previously-unseen', createdAt });
  assert.deepEqual(store.getState().chats, {});
  await store.getState().addMessageToChat('contact', {
    id: 'new',
    localTimestamp: store.getState().clearedBefore + 1,
  });
  assert.equal(store.getState().chats.contact[0].id, 'new');
  queryClient.clear();
});

test('delete chat affects only its conversation and preserves the cutoff after restart', async () => {
  const { app, store } = await setup();
  const { clearLocalHistory } = app.load('api/local-history.ts');
  const createdAt = new Date(Date.now() - 1000).toISOString();
  await store.getState().addMessageToChat('contact', { id: 'keep', createdAt });
  await store
    .getState()
    .addMessageToChat('group:1', { id: 'remove', createdAt });
  await clearLocalHistory('group:1');
  assert.equal(store.getState().chats['group:1'], undefined);
  assert.equal(store.getState().chats.contact[0].id, 'keep');
  await store.persist.rehydrate();
  await store
    .getState()
    .addMessageToChat('group:1', { id: 'delayed', createdAt });
  assert.equal(store.getState().chats['group:1'], undefined);
  await store.getState().addMessageToChat('group:1', {
    id: 'new',
    localTimestamp: store.getState().clearedChats['group:1'] + 1,
  });
  assert.equal(store.getState().chats['group:1'][0].id, 'new');
});

test('delete channel chat clears only the selected channel cache', async () => {
  const { app, store } = await setup();
  const { queryClient } = app.load('api/query-client.ts');
  const { clearLocalHistory } = app.load('api/local-history.ts');
  const createdAt = new Date(Date.now() - 1000).toISOString();
  for (const id of ['1', '2'])
    queryClient.setQueryData(['channel-posts', id], {
      pages: [{ items: [{ id: `post-${id}`, createdAt }] }],
      pageParams: [null],
    });
  await clearLocalHistory('channel:1');
  assert.deepEqual(
    queryClient.getQueryData(['channel-posts', '1']).pages[0].items,
    [],
  );
  assert.equal(
    queryClient.getQueryData(['channel-posts', '2']).pages[0].items.length,
    1,
  );
  assert.ok(store.getState().clearedChats['channel:1'] > 0);
  assert.equal(store.getState().clearedChats['channel:2'], undefined);
  queryClient.clear();
});

test('remote clear uses its server cutoff and preserves messages received after it', async () => {
  const { store, app } = await setup();
  const { clearLocalHistory } = app.load('api/local-history.ts');
  const cutoff = Date.now() - 5000;
  await store.getState().addMessageToChat('group:1', {
    id: 'old',
    createdAt: new Date(cutoff - 1).toISOString(),
  });
  await store.getState().addMessageToChat('group:1', {
    id: 'new',
    createdAt: new Date(cutoff + 1).toISOString(),
  });
  await clearLocalHistory('group:1', cutoff);
  assert.deepEqual(
    store.getState().chats['group:1'].map((message) => message.id),
    ['new'],
  );
  assert.equal(store.getState().deletedMessages.new, undefined);
  await clearLocalHistory('group:1', cutoff - 1000);
  assert.equal(store.getState().clearedChats['group:1'], cutoff);
  await store.getState().addMessageToChat('group:1', {
    id: 'delayed',
    createdAt: new Date(cutoff - 1).toISOString(),
  });
  assert.deepEqual(
    store.getState().chats['group:1'].map((message) => message.id),
    ['new'],
  );
});

test('recipient deletion requests wait for server acceptance and incoming room events remove local copies', async () => {
  const handlers = {};
  const sent = [];
  const connection = {
    connected: true,
    on: (event, handler) => {
      handlers[event] = handler;
    },
    timeout: () => ({
      emitWithAck: async (event, body) => {
        sent.push({ event, body });
        return { success: true, deletion: { ...body, cutoff: Date.now() } };
      },
    }),
  };
  const app = runtime('1', connection, {
    './client': { socket: connection },
    './channels': { syncChannelRooms: async () => {} },
    '@/api/rest/client': {},
    '@/store/account.store': {
      getState: () => ({ token: 'token', account: { id: 1 } }),
    },
  });
  const { useMessageStore: store } = app.load('store/message.strore.ts');
  await store.persist.rehydrate();
  const deletion = app.load('api/websocket/deletion.ts');
  const message = {
    id: 'message',
    from: '1',
    to: '2',
    createdAt: new Date().toISOString(),
  };
  await store.getState().addMessageToChat('2', message);
  await deletion.deleteChatMessage(message, true);
  assert.equal(sent[0].event, 'DELETE_CHAT');
  assert.equal(sent[0].body.chatId, '2');
  assert.equal(sent[0].body.messageId, 'message');
  assert.equal(store.getState().chats['2'], undefined);
  await store.getState().addMessageToChat('2', { ...message, id: 'remote' });
  deletion.listenDeletions(connection);
  handlers.CHAT_DELETED({
    chatId: '2',
    messageId: 'remote',
    cutoff: Date.now(),
  });
  assert.equal(store.getState().chats['2'], undefined);
  connection.connected = false;
  await assert.rejects(() => deletion.deleteChatHistory('2', true), /Connect/);
});

test('live deletions continue after token refresh and ignore events after an account switch', async () => {
  const handlers = {};
  const connection = {
    on: (event, handler) => {
      handlers[event] = handler;
    },
  };
  let auth = { token: 'original-token', account: { id: 1 } };
  const app = runtime('1', connection, {
    './client': { socket: connection },
    './channels': {},
    '@/api/rest/client': {},
    '@/store/account.store': { getState: () => auth },
  });
  const { useMessageStore: store } = app.load('store/message.strore.ts');
  await store.persist.rehydrate();
  const { listenDeletions } = app.load('api/websocket/deletion.ts');
  listenDeletions(connection);
  const createdAt = new Date(Date.now() - 1000).toISOString();
  await store.getState().addMessageToChat('2', { id: 'remove', createdAt });
  let updates = 0;
  const unsubscribe = store.subscribe(() => {
    updates++;
  });
  auth = { ...auth, token: 'renewed-token' };
  handlers.CHAT_DELETED({
    chatId: '2',
    messageId: 'remove',
    cutoff: Date.now(),
  });
  assert.equal(store.getState().chats['2'], undefined);
  assert.ok(updates > 0, 'mounted chat subscriptions must update immediately');
  await store
    .getState()
    .addMessageToChat('group:3', { id: 'group', createdAt });
  handlers.CHAT_DELETED({ chatId: 'group:3', cutoff: Date.now() });
  assert.equal(store.getState().chats['group:3'], undefined);
  await store.getState().addMessageToChat('2', { id: 'keep', createdAt });
  auth = { token: 'another-account', account: { id: 9 } };
  handlers.CHAT_DELETED({ chatId: '2', messageId: 'keep', cutoff: Date.now() });
  assert.equal(store.getState().chats['2'][0].id, 'keep');
  auth = { token: '', account: { id: 1 } };
  handlers.CHAT_DELETED({ chatId: '2', messageId: 'keep', cutoff: Date.now() });
  assert.equal(store.getState().chats['2'][0].id, 'keep');
  unsubscribe();
});
