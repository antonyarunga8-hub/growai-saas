# GrowAI for Android and iOS

A Flutter client for the same `/api/v1` the web app uses. Permissions, plan limits and publishing rules are decided by the server.

> CI is set up to run `flutter analyze`, the 23 tests, a signed Android release build and an unsigned iOS build. The app has not been run on a physical phone: see [compatibility](store/COMPATIBILITY.md). The API requests it sends are covered by `tests/integration/mobile.test.ts`. To publish it, follow the [release guide](store/RELEASE.md).

## Set up

```bash
cd growai_app
sh tool/platforms.sh com.yourcompany   # adds android/ and ios/; on Windows use Git Bash
flutter pub get && flutter analyze && flutter test
flutter run                    # Android emulator, server on this machine at port 3000
flutter run --dart-define=API_URL=https://app.example.com
```

The script runs `flutter create` and adds what this app needs: internet access, no token backups, a local server over HTTP in debug builds only, and the photo library text for iOS. Choose a name you own, because it becomes the permanent store identifier.

Git ignores both folders; the [release guide](store/RELEASE.md#1-identifier) says when to commit them. A release build refuses to start without an `https://` address:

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

Tokens are kept in the Keychain or Keystore. Nothing else is stored on the phone except the theme, the last open workspace and the reminder setting.

## Only on the web

Connecting social accounts, building an automation from scratch, billing, passwords, inviting people, comparing content versions, CSV import and export, the agency overview and the admin console. The app opens the web page for most of these. Push notifications from the server are not built; reminders are made on the phone.
