# Time Tracker mobile

Temporary Phase 1 connectivity shell built with Expo, React Native and TypeScript. SecureStore and Notifications are included and configured for later phases; the shell does not request notification permissions or write to cloud services.

Tested with Node.js 22.14.0 and npm 10.9.2. Copy `.env.example` to `.env` and set `EXPO_PUBLIC_API_URL`. For a physical phone, use the computer's LAN IP (for example `http://192.168.1.10:3000`) and set the backend HOST to 0.0.0.0 on a trusted network. Android Studio emulators normally reach the host at `http://10.0.2.2:3000`. Use localhost for web on the same computer.

```sh
npm install
npm run start
npm run web
npm run typecheck
npm run export:web
```

The EAS `development` profile is configured for an internal development client with the native modules needed in later phases. After configuring EAS credentials, build with `npx eas-cli build --profile development --platform android` or `ios`. No cloud services are configured in this phase.

## Dependency check

On 16 December 2026, npm audit reported three moderate findings along the Expo → @expo/fingerprint → minimatch dependency chain. npm proposed a downgrade to Expo 52.0.49. This project keeps SDK 58. Check for compatible updates before release.
