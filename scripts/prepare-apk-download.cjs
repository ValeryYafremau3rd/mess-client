const { copyFileSync, mkdirSync } = require('node:fs');
const path = require('node:path');

const clientRoot = path.resolve(__dirname, '..');
const publicDir = path.join(clientRoot, 'public');
mkdirSync(publicDir, { recursive: true });
copyFileSync(
  path.join(clientRoot, 'app-release.apk'),
  path.join(publicDir, 'app-release.apk'),
);
console.log('Prepared /app-release.apk for the web client.');
