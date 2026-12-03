// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const globals = require('globals');
const prettier = require('eslint-config-prettier');

module.exports = defineConfig([
  expoConfig,
  prettier,
  {
    files: ['tests/**/*.cjs', '*.js'],
    languageOptions: { globals: globals.node },
  },
  {
    ignores: [
      'dist/**',
      '.expo/**',
      'android/**',
      'ios/**',
      '.lint-report.json',
    ],
  },
]);
