# Build an Android APK on Windows

From `mess-client`, run:

```powershell
npm run build:apk
```

The script finds JDK 17 and the Android SDK, prepares the native project with
Expo, and builds a debug APK using Gradle. It sets environment variables only for
the build process. Run `npm install` first if dependencies are missing.
The script temporarily maps a free drive letter between T: and Z: to shorten
native build paths on Windows, and removes that mapping when the build finishes.

Output: `android/app/build/outputs/apk/debug/app-debug.apk`.

To check the installed tools without building:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/build-apk.ps1 -CheckTools
```

This debug APK requires Metro. In another terminal, run:

```powershell
npx expo start --dev-client --lan
```

For a physical phone, configure your computer's LAN IP and service ports under
**Account → Developer options**. Start the backend services separately.
