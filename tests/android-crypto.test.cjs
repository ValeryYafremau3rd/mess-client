const { test } = require('node:test');
const assert = require('node:assert/strict');
const { webcrypto } = require('node:crypto');
const { runtime } = require('./runtime.cjs');
const Module = require('node:module');
const fs = require('node:fs');
const babel = require('@babel/core');

// Exercise the actual Curve25519 dependency with the same transform as Metro,
// under React Native's UTF-8-only TextDecoder implementation.
const NativeTextDecoder = globalThis.TextDecoder;
globalThis.TextDecoder = class extends NativeTextDecoder {
  constructor(encoding = 'utf-8', options) {
    if (!['utf8', 'utf-8'].includes(encoding.toLowerCase()))
      throw new RangeError(`Unknown encoding: ${encoding}`);
    super(encoding, options);
  }
};
const loadJavaScript = Module._extensions['.js'];
Module._extensions['.js'] = function (module, filename) {
  if (filename.replace(/\\/g, '/').endsWith('/@privacyresearch/curve25519-typescript/lib/built/curveasm.js')) {
    const result = babel.transformSync(fs.readFileSync(filename, 'utf8'), {
      filename,
      configFile: false,
      babelrc: false,
      plugins: [require('../scripts/babel-curve-decoder.cjs')],
    });
    module._compile(result.code, filename);
    return;
  }
  return loadJavaScript(module, filename);
};

test('Signal works with a UTF-8-only decoder and secure randomness without SubtleCrypto', async () => {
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
