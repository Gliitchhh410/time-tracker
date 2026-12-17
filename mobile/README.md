# Time Tracker mobile

Expo and React Native employee app. See the [setup guide](../README.md) for workflows and limitations. Sign in with an employee account for live data. Clock and Shifts check for schedule changes every 15 seconds while active.

Tested with Node.js 22.14.0 and npm 10.9.2. Copy `.env.example` to `.env` and set `EXPO_PUBLIC_API_URL`. For a physical phone, use the computer's LAN IP (for example `http://192.168.1.10:3000`) and set the backend HOST to 0.0.0.0 on a trusted network. Android Studio emulators normally reach the host at `http://10.0.2.2:3000`. Use localhost for web on the same computer.

```sh
npm install
npm run start
npm run web
npm run typecheck
npm run export:web
```

The EAS `development` profile is configured for an internal development client with the native modules needed in later phases. After configuring EAS credentials, build with `npx eas-cli build --profile development --platform android` or `ios`. Set the timetracker://reset-password redirect in Supabase for native recovery. Test delivery on a physical device.

## Dependency check

The app uses Expo SDK 58. Review npm audit results before release.

See the [architecture and regression guide](../docs/verification.md). Type checking requires [the shared API declarations](../shared/api.d.ts) in the parent workspace.
