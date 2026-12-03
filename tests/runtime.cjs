const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');
const ts = require('typescript');

// Test-only workaround for an undeclared global in the crypto library's Node branch.
global.quit_ = undefined;
const root = path.resolve(__dirname, '..');
function runtime(owner, socket = {}, overrides = {}) {
  const values = new Map();
  const storage = {
    getItem: async (key) => values.get(key) ?? null,
    setItem: async (key, value) => {
      values.set(key, value);
    },
    removeItem: async (key) => {
      values.delete(key);
    },
  };
  const cache = new Map();
  const account = { getState: () => ({ account: { id: owner } }) };
  function load(relative) {
    const filename = path.resolve(root, relative);
    if (cache.has(filename)) return cache.get(filename).exports;
    const module = { exports: {} };
    cache.set(filename, module);
    const output = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
      },
    }).outputText;
    const nativeRequire = createRequire(filename);
    const localRequire = (name) => {
      if (name in overrides) return overrides[name];
      if (name === 'expo-crypto')
        return {
          getRandomBytes: (size) =>
            new Uint8Array(require('node:crypto').randomBytes(size)),
          getRandomValues: (array) =>
            require('node:crypto').webcrypto.getRandomValues(array),
          randomUUID: require('node:crypto').randomUUID,
        };
      if (name === 'react-native') return { Platform: { OS: 'web' } };
      if (name === '@react-native-async-storage/async-storage') return storage;
      if (name === '@/store/account.store') return account;
      if (name === '../client') return { socket };
      if (name.startsWith('.') || name.startsWith('@/')) {
        const candidate = name.startsWith('@/')
          ? path.join(root, name.slice(2))
          : path.resolve(path.dirname(filename), name);
        if (fs.existsSync(candidate + '.ts')) return load(candidate + '.ts');
      }
      return nativeRequire(name);
    };
    vm.runInThisContext(`(function(require,module,exports){${output}\n})`, {
      filename,
    })(localRequire, module, module.exports);
    return module.exports;
  }
  return { load, values, storage };
}
module.exports = { runtime };
