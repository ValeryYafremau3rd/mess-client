const { test } = require('node:test');
const assert = require('node:assert/strict');
const { runtime } = require('./runtime.cjs');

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
