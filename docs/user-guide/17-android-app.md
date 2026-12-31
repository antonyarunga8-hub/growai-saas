# Android app

Use this guide to install a test version of the Android app and learn what it does differently from the web.

## Before you start

- **The app is not in Google Play.** Someone has to build it from this repository and give you the file, called an APK.
- **Role.** The app uses the same account, roles and plan limits as the web.
- **Server.** The app works only with the GrowAI server whose address was set when it was built. That server must be running and reachable from your phone.
- **Android version.** This project does not set a minimum. The Flutter version used for the build decides.

Pictures in this guide show example records and come from a test build on an emulator.

![Sign-in screen on Android](../system-snapshots/10-mobile/android-sign-in.jpg)

## Build a test APK

For the person who builds it. You need Flutter 3.22 or newer, the Android SDK and, on Windows, Git Bash.

1. Open a terminal in `growai_app`.
2. Add the Android and iOS folders. Do this once, and use a name you own:

   ```bash
   sh tool/platforms.sh com.yourcompany
   ```

3. Build, using your server's address:

   ```bash
   flutter build apk --debug --dart-define=API_URL=https://growai.example.test
   ```

4. The file is `build/app/outputs/flutter-apk/app-debug.apk`.

A debug build may also use an `http://` address, such as a computer on your own network. Without `API_URL`, it looks for a server on the computer that runs the Android emulator, so it does not work on a real phone.

A release build (`flutter build apk --release`) needs an `https://` address. Without your own signing key it is signed with a debug key. That is enough for testing, but stores refuse it.

## Install it

1. Copy the APK to the phone and open it. Or connect the phone with USB debugging on, and run `adb install build/app/outputs/flutter-apk/app-debug.apk`.
2. If Android warns about unknown apps, allow it for the app you opened the file with. Only do this for a file from someone you trust.
3. Open **GrowAI**. You see the sign-in screen.

There are no automatic updates. To update, install a newer APK.

## Sign in

1. Type your **Email** and **Password**, then select **Sign in**.
2. If two-step sign-in is on, type the **Code** from your authenticator app, or a recovery code.

You can also use **Create account** and **Forgot password**. There is no Google sign-in in the app. If you use Google on the web, first set a password there: sign out and choose **Forgot password**. This needs a server that can send email.

## Find your way around

![Home on Android](../system-snapshots/10-mobile/android-dashboard.jpg)

The bar at the bottom has **Home**, **Calendar**, **Studio**, **Inbox** and **More**. Everything else is under **More**. Clients see only **Calendar** and **More**.

![The More screen on Android](../system-snapshots/10-mobile/android-navigation.jpg)

- The question mark at the top of some screens opens a guided tour.
- Switch workspace, appearance and reminders in **More**, **Settings**.

## What is different from the web

| Task | In the app |
|---|---|
| Post times | Your phone's time, not the workspace's |
| Calendar | A list by month. No dragging |
| Image for a post | Choose from the library, or paste a public link |
| Media | Upload one image at a time, no video or documents |
| Pipelines | Lists instead of boards |
| Automations | Switch on, off, delete, approve. Build them on the web |
| Reports | Create and read. No CSV or printing |
| Add numbers | One day at a time. No CSV import |

These are on the web only: connecting social accounts, plan and billing, changing your password, inviting people, webhooks, API keys, setting the workspace's time zone and currency, comparing content versions, CSV files, the agency overview and the admin console. The app opens the web page for several of them. You may have to sign in there separately.

The app sells nothing and does not link to the page where plans are sold. Before the first AI request it asks whether your text may be sent to OpenAI.

## Limits

- No push notifications. The phone can show its own reminders: see [Notifications and preferences](16-notifications-and-preferences.md).
- You need a connection. Without one, a screen you already opened can show what it loaded last, until the app closes. You cannot save changes offline.

## If something goes wrong

| Message | What to do |
|---|---|
| "You appear to be offline. Check your connection and try again." | Check the connection, and that the server address in the build is right |
| "The server took too long to answer. Try again." | Wait a moment, then try again |
| "This build has no secure server address..." | Build again with an `https://` address |
| "Your session ended. Please sign in again." | Sign in. This also happens after a password change |
| "That email and password do not match" | Check both, or use **Forgot password** |

## Next

- [iOS app](18-ios-app.md)
- [Web app](19-web-app.md)
- [Troubleshooting](20-troubleshooting-and-faq.md)
