const { test } = require('node:test');
const assert = require('node:assert/strict');
const { runtime } = require('./runtime.cjs');

test('server overrides apply to every service, persist and reset to configured defaults', async () => {
  const defaults = {
    EXPO_PUBLIC_REST_API_URL: 'http://localhost:3000',
    EXPO_PUBLIC_GRAPHQL_API_URL: 'http://localhost:3003/graphql',
    EXPO_PUBLIC_WEBSOCKET_API_URL: 'http://localhost:3002',
    EXPO_PUBLIC_FILE_API_URL: 'http://localhost:3004',
    EXPO_PUBLIC_WEBSOCKET_PATH: '/socket.io/',
  };
  const previous = Object.fromEntries(
    Object.keys(defaults).map((key) => [key, process.env[key]]),
  );
  Object.assign(process.env, defaults);
  try {
    const first = runtime('test');
    const config = first.load('config/api.ts');
    const options = {
      address: '192.168.1.42',
      ports: {
        rest: '4000',
        graphql: '4003',
        websocket: '4002',
        files: '4004',
      },
    };
    await config.saveDeveloperSettings(options);
    assert.equal(config.API_CONFIG.rest, 'http://192.168.1.42:4000');
    assert.equal(config.API_CONFIG.graphql, 'http://192.168.1.42:4003/graphql');
    assert.equal(config.API_CONFIG.websocket, 'http://192.168.1.42:4002');
    assert.equal(config.API_CONFIG.files, 'http://192.168.1.42:4004');
    assert.equal(config.API_CONFIG.websocketPath, '/socket.io/');
    const restarted = runtime(
      'test',
      {},
      { '@react-native-async-storage/async-storage': first.storage },
    ).load('config/api.ts');
    await restarted.loadDeveloperSettings();
    assert.deepEqual(restarted.getServerOptions(), options);
    await restarted.saveDeveloperSettings(restarted.defaultServerOptions());
    assert.equal(
      restarted.API_CONFIG.graphql,
      defaults.EXPO_PUBLIC_GRAPHQL_API_URL,
    );
    assert.equal(restarted.API_CONFIG.files, defaults.EXPO_PUBLIC_FILE_API_URL);
    await config.loadDeveloperSettings();
    assert.deepEqual(config.getServerOptions(), config.defaultServerOptions());
    for (const address of [
      'http://localhost',
      'localhost:3000',
      'host/path',
      'user@host',
      'host?query',
    ])
      assert.throws(() =>
        config.normalizeServerOptions({ ...options, address }),
      );
    for (const port of ['0', '65536', '-1', '1.5', 'hello'])
      await assert.rejects(
        config.saveDeveloperSettings({
          ...options,
          ports: { ...options.ports, rest: port },
        }),
      );
    assert.equal(config.API_CONFIG.rest, defaults.EXPO_PUBLIC_REST_API_URL);
    await config.saveDeveloperSettings({
      ...config.defaultServerOptions(),
      ports: { ...config.defaultServerOptions().ports, rest: '80' },
    });
    assert.equal(config.API_CONFIG.rest, 'http://localhost');
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
