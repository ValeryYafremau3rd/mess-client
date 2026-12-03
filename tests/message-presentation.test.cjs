const { test } = require('node:test');
const assert = require('node:assert/strict');
const { runtime } = require('./runtime.cjs');

test('message dates prefer server time, fall back to receipt time and hide invalid dates', () => {
  const { messageDate } = runtime('test').load(
    'components/chat/message-presentation.ts',
  );
  const createdAt = '2026-12-02T12:00:00Z';

  assert.equal(
    messageDate({ createdAt, localTimestamp: 1 }).toISOString(),
    createdAt.replace('Z', '.000Z'),
  );
  assert.equal(
    messageDate({ createdAt: 'invalid', localTimestamp: 1234 }).getTime(),
    1234,
  );
  assert.equal(messageDate({}), undefined);
  assert.equal(messageDate({ localTimestamp: Infinity }), undefined);
});

test('day labels follow local calendar boundaries including year changes', () => {
  const { messageDayLabel } = runtime('test').load(
    'components/chat/message-presentation.ts',
  );
  const now = new Date(2027, 0, 1, 0, 5);

  assert.equal(messageDayLabel(new Date(2027, 0, 1, 0, 1), now), 'Today');
  assert.equal(
    messageDayLabel(new Date(2026, 11, 31, 23, 59), now),
    'Yesterday',
  );
  assert.match(messageDayLabel(new Date(2026, 11, 30), now), /2026/);
});
