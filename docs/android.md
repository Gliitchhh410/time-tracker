# Android testing and reminders

## Test with Expo Go

Use disposable accounts on trusted Wi-Fi. Keep the normal API on localhost for the dashboard. In a separate backend terminal set HOST to the computer's Wi-Fi IPv4 address and PORT to 3001, then run `npm run dev`. From mobile run `npx expo start --go --lan` and scan the QR code with Expo Go. Leave EXPO_PUBLIC_API_URL unset for native development to use the Expo host on port 3001. If set, it must point to the computer rather than localhost. Use HTTPS for a deployed build.

In the phone browser check http://192.168.1.9:3001/health and http://192.168.1.9:8081/status using your own IP and Expo port. Expect a healthy JSON response and a running packager. Check Expo Go supports the installed SDK if the bundle fails.

Sign in as employee-1 and sign in on the desktop as manager. Clock in, confirm Working, start a break, confirm On break, end it, clock out and approve the entry. Verify History and the weekly report. Try changing a photo and reopening the app.

## Android remote push

Remote push requires a development build. Supabase stores preferences, Expo builds the app and sends messages, and Firebase delivers them to Android.

1. Open the assessment project in [Supabase](https://supabase.com/dashboard). Choose SQL Editor and New query. With the original schema already installed, copy [the push migration](../backend/supabase/migrations/202612170001_push_reminders.sql) into the editor and run it **once**. Run the query below separately. Expect two rows with row-level security enabled.
2. Open [Firebase](https://console.firebase.google.com/), choose or create a project and add an Android app with package `com.timetracker.mobile`. Download the Android client file google-services.json. Keep it out of Git.
3. From mobile, run `npx eas-cli login` and `npx eas-cli init` to link the Expo project. The app reads extra.eas.projectId. Follow the [Expo FCM V1 guide](https://docs.expo.dev/push-notifications/fcm-credentials/) to configure the Firebase service account with Expo. This private credential is different from the Android client file. Keep it outside the repository and never put it in chat or in a mobile environment variable.
4. For cloud builds, add GOOGLE_SERVICES_JSON as a file variable in the Expo development environment using the Android client file. The included mobile/app.config.ts reads this variable. For local builds put the client file in mobile/google-services.json. Keep the Firebase Admin private key outside the repository. Run `npx eas-cli build --profile development --platform android` to upload the build to Expo after reviewing visibility and any charges. Install the resulting APK.
5. Set PUSH_ENABLED=true in backend/.env for one worker and restart it. Set EXPO_PUBLIC_REMOTE_PUSH=true in mobile/.env and run `npx expo start --dev-client --lan`. In the installed development app open Profile, enable reminders and allow notifications.
6. Schedule a test shift ten minutes ahead for a disposable employee. Background the app and leave the worker running. It checks every minute. Verify a single alert on the device. For breaks, verify an employee reaching the configured net work threshold with insufficient break time. Test opt-out too. Expo acceptance alone does not prove delivery.

```sql
select relname, relrowsecurity from pg_class
where relnamespace = 'public'::regnamespace
  and relname in ('push_devices','push_outbox');
```

See [Expo setup](https://docs.expo.dev/push-notifications/push-notifications-setup/) and [worker notes](../backend/PUSH_SETUP.md). Leave both flags false to use local reminders.

## Recovery links

Use an inbox you control. The seeded example.com addresses cannot receive mail. In Supabase Authentication URL Configuration allow the exact employee URL and recovery redirect. For desktop tests use http://localhost:8081/ for both, and open the email on that computer. For the installed development build allow timetracker://reset-password and set SUPABASE_RESET_REDIRECT_URL accordingly. Restart the API after changing environment settings. Verify that a fresh link changes the password and an expired link offers a retry.
