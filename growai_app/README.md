# GrowAI for Android and iOS

A Flutter client for the same `/api/v1` the web app uses. Permissions, plan limits and publishing rules are decided by the server.

> Written without a Flutter SDK available, so it has not yet been analysed, compiled or run. The API requests it sends are covered by `tests/integration/mobile.test.ts`. CI runs `flutter analyze` and `flutter test` on the first push.

## Set up

```bash
cd growai_app
flutter create . --platforms=android,ios --org com.example --project-name growai_app
rm test/widget_test.dart       # the template's counter test
flutter pub get && flutter analyze && flutter test
flutter run                    # Android emulator, server on this machine at port 3000
flutter run --dart-define=API_URL=https://app.example.com
```

`flutter create` adds the `android/` and `ios/` folders and keeps the existing code. Choose your own `--org`: it becomes the permanent store identifier. Then add:

- `android/app/src/main/AndroidManifest.xml`: `<uses-permission android:name="android.permission.INTERNET"/>`, and `android:allowBackup="false"` on `<application>` so tokens are not copied into backups.
- `android/app/src/debug/AndroidManifest.xml`: `<application android:usesCleartextTraffic="true"/>` for a local server.
- `ios/Runner/Info.plist`: `NSPhotoLibraryUsageDescription`, for uploading images.

Commit those folders afterwards. A release build refuses to start without an `https://` address:

```bash
flutter build appbundle --release --dart-define=API_URL=https://app.example.com
```

## How it is built

| File | Role |
|---|---|
| `lib/api.dart` | Requests, token renewal (one at a time, because a refresh token works once), offline cache in memory |
| `lib/session.dart` | Who is signed in, the open workspace, permissions, theme |
| `lib/forms.dart`, `lib/screens/records.dart` | Every CRM and CMS list and form, drawn from `GET /api/v1/schema` |
| `lib/screens/` | Home, calendar, studio, inbox, growth, account |

Tokens are kept in the Keychain or Keystore. Nothing else is stored on the phone except the theme and the last open workspace.

## Only on the web

Connecting social accounts, building an automation from scratch, billing, passwords, inviting people, comparing content versions, CSV import and export, the agency overview and the admin console. The app opens the web page for most of these. Push notifications are not built.
