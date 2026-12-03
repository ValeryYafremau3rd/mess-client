# Unit tests

Use Node.js 22.12 or newer and install dependencies with `npm ci`.

```sh
npm run test:unit
npm test
npm run typecheck
```

`test:unit` covers message retention, date labels, developer settings, and local
account cleanup. `npm test` also runs the existing encrypted message and group
flows. Tests use Node's built-in test runner, in-memory storage, and mocked network
clients; Expo, a backend, databases, and production environment files are not needed.

Place focused logic tests in `tests/*.unit.test.cjs`; both commands discover these
automatically. The test-only loader in `tests/runtime.cjs` loads TypeScript modules
and replaces native platform dependencies. Keep time-based tests deterministic by
passing fixed timestamps instead of waiting for timers.

## Android release APK on Windows

Run `npm run build:apk:release` from `mess-client`. The build uses
`.env.production` and embeds the JavaScript bundle, so Metro is not required.
The APK is written to `android/app/build/outputs/apk/release/app-release.apk`.
Clear saved developer server overrides in the app to use the production URLs.
The current Android release configuration uses the debug signing key for local
testing; configure a private release key before public distribution.

# Client environments

Run these commands from `mess-client` after starting the matching backend:

| Backend                                    | Environment file      | Browser command          |
| ------------------------------------------ | --------------------- | ------------------------ |
| Original Docker Compose stack through Kong | `.env.docker-compose` | `npm run web:compose`    |
| Standalone Node.js service                 | `.env.single-service` | `npm run web:single`     |
| Deployed single service on Render          | `.env.production`     | `npm run web:production` |

`npm run web` defaults to the single service. The two commands are defined directly
in `package.json`, use Node.js 22's `--env-file` option, disable Expo's automatic
dotenv loading, and clear Metro's cache. They do not copy or overwrite environment
files. Stop Expo before changing profiles.

The production profile connects to `https://mess-server-8sq8.onrender.com`.
`npm run web:production` runs the local browser client against that backend.
Use `npm run build:web:production` to export the production web build into `dist`.
Clear saved developer host/port overrides when using the deployed backend.

Both backends expose port 3000. Docker Compose routes Socket.IO through
`/websocket/socket.io/`; the single service uses `/socket.io/`. Start only the
backend you intend to use on that port.

Edit the chosen profile for remote hosting or physical phones. Browser clients
use localhost by default; the Android emulator substitutes `10.0.2.2`. Set the
native host to your computer's LAN address for a physical device. For remote
hosting, use the backend's HTTPS origin for all four URLs. Never put database
credentials or signing secrets in these public client environment files.

Clear saved developer port overrides when changing backend setups. The two
backends have separate accounts and data; use an account belonging to the selected
backend.

## Deploy the browser client to Render

The repository includes `render.yaml` for a Static Site. The Expo web export is
a single-page app with a rewrite to `index.html`, allowing refresh/deep links to
dynamic contact, group, and channel routes. There is no frontend Node server or
Docker container to run in production.

1. Commit and push the client to its GitHub repository, including `.env.production`,
   `render.yaml`, `app.json`, `package.json`, and `package-lock.json`. The production
   environment file contains only public API URLs, not server credentials.
2. In Render, select **New > Static Site** and connect the `mess-client` repository.
3. Select the branch containing these changes. Leave **Root Directory** blank
   when the repository root is this `mess-client` directory.
4. Set **Build Command** to `npm ci --include=dev && npm run build:web:production`.
5. Set **Publish Directory** to `dist`, environment variable `NODE_VERSION=22`,
   and `ELECTRON_SKIP_BINARY_DOWNLOAD=1` (the browser build does not need Electron).
6. Add a rewrite: source `/*`, destination `/index.html`, action **Rewrite**.
7. Deploy. Alternatively, create a Blueprint from the repository's `render.yaml`
   to apply these settings and cache/security headers automatically.

The API endpoint is `https://mess-server-8sq8.onrender.com`, embedded during the
production build. Add your resulting frontend HTTPS origin to the backend's
`CORS_ORIGINS` (or keep `*` if that is your intended policy). No database URL or
JWT signing secret belongs in the frontend settings. Existing local development
accounts are not automatically transferred to the new browser origin.

Static hosting and routing references:
[Render Static Sites](https://render.com/docs/static-sites),
[Render rewrites](https://render.com/docs/redirects-rewrites).
