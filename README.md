# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Password recovery

In Supabase Auth → URL Configuration, allow `eduflow://reset-password` for native builds. If you deploy the Expo web app, also allow its exact `https://<app-origin>/reset-password` URL. Use the Supabase recovery email template's `{{ .ConfirmationURL }}` link so Supabase can verify the email request before redirecting.

To smoke-test a release, request a link from **Forgot password?** using a test account. Open the email link on a device with a development or release build, set a new password, and sign in with it. Repeat with the app already open, then open the used email link and confirm that it offers to send a new one.

## Over-the-air updates

Before building or publishing, verify the target EAS environment has the intended Supabase and payment configuration. Start with the public variables in `.env.example` and include any WhatsApp overrides used by that environment. Expo inlines `EXPO_PUBLIC_*` values into the app bundle.

Create an internal Android APK and install it on a test device. For the first OTA test, make a small, visible JavaScript change and publish it to `preview`:

```bash
eas build --profile preview --platform android
eas update --channel preview --environment preview --platform android --message "Verify Android OTA delivery"
```

Open the APK with a network connection to let it download the update, then close and reopen it. Confirm the change appears without reinstalling, and smoke-test sign-in and navigation. Use matching `production` channel and environment settings for approved releases. Monitor the rollout in the Expo dashboard and roll back to the last working update if needed.

Users need to install an OTA-enabled build once. If a native dependency or native configuration change produces a new runtime fingerprint, ship a new native build for that runtime before publishing updates to it.

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **app-example** directory and create a blank **app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
