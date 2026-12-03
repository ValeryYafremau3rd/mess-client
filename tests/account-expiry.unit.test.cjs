const { test } = require('node:test');
const assert = require('node:assert/strict');
const { runtime } = require('./runtime.cjs');

/** Build an isolated account cleanup environment with in-memory storage. */
function cleanupFixture(entries = {}) {
  const values = new Map(Object.entries(entries));
  const calls = { account: 0, messages: 0, cache: 0, scans: 0 };
  const storage = {
    async getAllKeys() {
      calls.scans += 1;
      return [...values.keys()];
    },
    async getItem(key) {
      return values.get(key) ?? null;
    },
    async removeItem(key) {
      values.delete(key);
    },
  };
  const { expireLocalAccount } = runtime(
    '42',
    {},
    {
      '@react-native-async-storage/async-storage': storage,
      '@/store/account.store': {
        getState: () => ({
          account: { id: 42 },
          deleteAccount: () => {
            calls.account += 1;
          },
        }),
      },
      '@/store/message.strore': {
        useMessageStore: {
          getState: () => ({
            deleteAll: () => {
              calls.messages += 1;
            },
          }),
        },
      },
      './query-client': {
        queryClient: {
          clear: () => {
            calls.cache += 1;
          },
        },
      },
    },
  ).load('api/account-expiry.ts');

  return { expireLocalAccount, values, calls, storage };
}

test('expiry clears current-account data while preserving other accounts and settings', async () => {
  const fixture = cleanupFixture({
    'signal:42:identity': 'private',
    'signal:7:identity': 'other account',
    'signal:legacy-owner': '7',
    session_other: 'legacy data owned by 7',
    OFFLINE_CHATS: 'cached chats',
    settings: 'preferences',
  });

  await fixture.expireLocalAccount();

  assert.equal(fixture.values.has('signal:42:identity'), false);
  assert.equal(fixture.values.has('OFFLINE_CHATS'), false);
  assert.equal(fixture.values.get('signal:7:identity'), 'other account');
  assert.equal(fixture.values.has('session_other'), true);
  assert.equal(fixture.values.get('settings'), 'preferences');
  assert.deepEqual(fixture.calls, {
    account: 1,
    messages: 1,
    cache: 1,
    scans: 1,
  });
});

test('expiry removes legacy Signal keys only for their recorded owner', async () => {
  const fixture = cleanupFixture({
    'signal:legacy-owner': '42',
    libsignal_identity: 'key',
    prekey_1: 'key',
    signed_prekey_1: 'key',
    session_peer: 'session',
    identity_key_peer: 'identity',
    settings: 'preferences',
  });

  await fixture.expireLocalAccount();

  assert.deepEqual([...fixture.values.keys()], ['settings']);
});

test('concurrent expiry requests share cleanup and a later request can run again', async () => {
  const fixture = cleanupFixture();
  const first = fixture.expireLocalAccount();
  const second = fixture.expireLocalAccount();

  assert.equal(first, second);
  await Promise.all([first, second]);
  assert.equal(fixture.calls.scans, 1);

  await fixture.expireLocalAccount();
  assert.equal(fixture.calls.scans, 2);
});

test('failed cleanup releases its lock so storage failures can be retried', async () => {
  const fixture = cleanupFixture();
  const getAllKeys = fixture.storage.getAllKeys;
  fixture.storage.getAllKeys = async () => {
    throw new Error('Storage unavailable');
  };

  await assert.rejects(fixture.expireLocalAccount(), /Storage unavailable/);

  fixture.storage.getAllKeys = getAllKeys;
  await fixture.expireLocalAccount();
  assert.equal(fixture.calls.scans, 1);
});
