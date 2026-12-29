# iOS app

Use this guide to run the iPhone app for testing and to know what is not available yet.

## Before you start

- **The app is not in the App Store or TestFlight, and no signed build exists.** There is no file that you can simply install.
- To run it you need a Mac with Xcode, and Flutter 3.22 or newer.
- To install it on a real iPhone you also need an Apple Developer signing identity. The simulator does not need one.
- **Role.** The app uses the same account, roles and plan limits as the web.
- **Server.** You need a running GrowAI server that the simulator or iPhone can reach.
- **iOS version.** This project does not set a minimum. The Flutter version used for the build decides.

If you have none of these, use the [web app](19-web-app.md) in the browser on your iPhone. It adapts to small screens.

Pictures in this guide show example records and come from a test build on a simulator.

![Sign-in screen on iOS](../system-snapshots/10-mobile/ios-sign-in.jpg)

## Run it in the simulator

1. On the Mac, open a terminal in `growai_app`.
2. Add the iOS and Android folders. Do this once, and use a name you own:

   ```bash
   sh tool/platforms.sh com.yourcompany
   ```

3. Start an iPhone simulator from Xcode, then find its identifier with `flutter devices`.
4. Run the app with your server's address. For a server on the same Mac:

   ```bash
   flutter run -d <identifier> --dart-define=API_URL=http://localhost:3000
   ```

The app opens on the sign-in screen. Always give `API_URL`. The built-in default is meant for the Android emulator.

## Install it on an iPhone

1. Do steps 1 and 2 above.
2. Open `ios/Runner.xcworkspace` in Xcode. Under **Signing & Capabilities**, choose your team.
3. Connect the iPhone. If iOS asks, trust the computer and turn on Developer Mode.
4. Run the release version with your server's `https://` address:

   ```bash
   flutter run --release -d <identifier> --dart-define=API_URL=https://growai.example.test
   ```

This route follows the normal Flutter process. The project's own checks compile the app for iPhone without signing it, so installing on a real iPhone has not been verified here.

## Sign in and look around

1. Type your **Email** and **Password**, then select **Sign in**. If two-step sign-in is on, type the **Code** too.
2. Use the bar at the bottom: **Home**, **Calendar**, **Studio**, **Inbox** and **More**. Clients see only **Calendar** and **More**.

![Home on iOS](../system-snapshots/10-mobile/ios-dashboard.jpg)

![The More screen on iOS](../system-snapshots/10-mobile/ios-navigation.jpg)

There is no Google or Apple sign-in in the app. If you use Google on the web, set a password first: sign out there and choose **Forgot password**. This needs a server that can send email.

The screens are the same as on Android. For what differs from the web, see [What is different from the web](17-android-app.md#what-is-different-from-the-web).

The first time you select **Upload image** in **Media**, iOS may ask about your photos. The app explains it as "Choose photos to add to your media library."

## Turn on reminders

1. Open **More**, **Settings**.
2. Under **On this phone**, switch on **Remind me on this phone** and allow notifications.

The phone plans up to 50 reminders each time you open the app. Details are in [Notifications and preferences](16-notifications-and-preferences.md).

## Limits

- No push notifications, widgets or Apple Watch app.
- No automatic updates. Install a new build to update.
- You need a connection. Changes cannot be saved offline.

## If something goes wrong

| Message | What to do |
|---|---|
| "android/ or ios/ already exists" | The folders are already there. Skip that step |
| "You appear to be offline. Check your connection and try again." | Check that the server is running and `API_URL` is right |
| "This build has no secure server address..." | Build again with an `https://` address |
| "Allow notifications for GrowAI in your phone's settings first." | Allow them in iOS Settings, then switch the reminder on again |
| Xcode reports a signing error | Choose a team, and use an app name in step 2 that you own |

## Next

- [Android app](17-android-app.md)
- [Web app](19-web-app.md)
