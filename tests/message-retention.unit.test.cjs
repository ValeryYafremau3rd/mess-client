const { test } = require('node:test');
const assert = require('node:assert/strict');
const { runtime } = require('./runtime.cjs');

const { messageTime, retainMessages, MESSAGE_TTL_MS } = runtime('test').load(
  'api/websocket/message-retention.ts',
);
const now = Date.parse('2026-12-03T12:00:00Z');

test('message time prefers server creation time and falls back to local receipt time', () => {
  assert.equal(
    messageTime({ createdAt: new Date(now).toISOString(), localTimestamp: 1 }),
    now,
  );
  assert.equal(messageTime({ createdAt: 'invalid', localTimestamp: 123 }), 123);
  assert.equal(messageTime({}), 0);
});

test('retention removes messages exactly at the one-hour boundary', () => {
  const oldestAllowed = {
    id: 'keep',
    localTimestamp: now - MESSAGE_TTL_MS + 1,
  };
  const expired = { id: 'drop', localTimestamp: now - MESSAGE_TTL_MS };

  const result = retainMessages({ chat: [expired, oldestAllowed] }, now);

  assert.deepEqual(
    result.chat.map((message) => message.id),
    ['keep'],
  );
});

test('explicit expiry overrides a recent receipt timestamp', () => {
  const message = { localTimestamp: now - 1000 };
  const chats = {
    chat: [
      { ...message, id: 'expired', expiresAt: new Date(now).toISOString() },
      { ...message, id: 'invalid', expiresAt: 'invalid' },
      { ...message, id: 'active', expiresAt: new Date(now + 1).toISOString() },
    ],
  };

  assert.deepEqual(
    retainMessages(chats, now).chat.map((item) => item.id),
    ['active'],
  );
});

test('retention drops empty conversations and leaves the input unchanged', () => {
  const message = Object.freeze({ id: 'keep', localTimestamp: now });
  const chats = Object.freeze({
    active: Object.freeze([message]),
    empty: Object.freeze([]),
    expired: Object.freeze([{ localTimestamp: now - MESSAGE_TTL_MS }]),
  });

  const result = retainMessages(chats, now);

  assert.deepEqual(Object.keys(result), ['active']);
  assert.notEqual(result, chats);
  assert.notEqual(result.active, chats.active);
  assert.equal(chats.expired.length, 1);
});
