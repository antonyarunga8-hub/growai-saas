# Phone release guide

How to take the app from this repository to Google Play and the App Store. Texts are in [listing.md](listing.md), tested devices in [COMPATIBILITY.md](COMPATIBILITY.md), changes in [CHANGELOG.md](../CHANGELOG.md).

**The app is not ready to submit.** It has never been in a store, signed with a real key, or run on a physical phone, and no server is deployed for it to talk to. The [open points](#open-points-before-submission) come first.

Store rules were looked up on 29 December 2026. They change often, so open each link again before submitting. Apple's pages could not be opened directly from here and were read through search excerpts; those rows are marked †.

## What exists and what is missing

| Part | State |
|---|---|
| App code, icons, launch screen | In the repository |
| Play icon 512 × 512 and feature graphic 1024 × 500 | `store/play-icon.png`, `store/play-feature.png` |
| Android and iOS project folders | Made by `tool/platforms.sh`; ignored by git |
| Signed Android build, unsigned iOS build | Set up in CI with a throwaway key and the name `com.example`. Neither can be published. The result for commit e1d5166 was not known when this was written |
| Screenshots | None ready. `docs/system-snapshots` is for evidence: its AI answers come from a stand-in, and the iPhone size is not the one Apple asks for |
| Production server with HTTPS | **Owner** |
| Store identifier, upload key, Apple and Google developer accounts | **Owner** |
| Support address, privacy page address, reviewed legal pages | **Owner** |
| Test on real phones | **Owner** |

## Open points before submission

| Point | Why | Options |
|---|---|---|
| Settings has "Plan and billing", which opens the web page where plans are sold. Some limit messages from the server say "Upgrade" | Google Play does not let apps lead people to another way to pay for digital features, outside its regional programs ([payments policy](https://support.google.com/googleplay/android-developer/answer/9858738), [questions](https://support.google.com/googleplay/android-developer/answer/10281818)). Apple allows a free companion to a paid web tool only without purchases or calls to purchase inside, guideline 3.1.3(f), with different link rules in the US ([guidelines](https://developer.apple.com/app-store/review/guidelines/)) † | Simplest: remove the link and use neutral messages in the phone app. Otherwise add in-app purchases, or join a regional program |
| No web page explains account deletion to someone who is not signed in | Play needs a link that works without the app and names the app or developer ([requirement](https://support.google.com/googleplay/android-developer/answer/13327111)) | Add a public page |
| The app does not say that AI requests go to OpenAI, or ask permission | Apple's guideline 5.1.2(i) asks for clear disclosure and explicit permission before personal data goes to third-party AI ([news, November 2025](https://developer.apple.com/news/?id=ey6d8onl)) †. The privacy page names OpenAI, which may not be enough | Ask once, before the first AI request |
| No button to report an AI result | Play asks for in-app reporting in the AI apps it covers ([policy](https://support.google.com/googleplay/android-developer/answer/13985936)). A writing tool may not be covered; the owner should decide | Add "Report" to AI results. Support is the only route today |

## 1. Identifier

Choose a name based on a domain you own. It cannot be changed after the first upload.

```bash
cd growai_app
sh tool/platforms.sh com.yourcompany    # Git Bash on Windows; iOS builds need a Mac
```

By Flutter's convention this gives `com.yourcompany.growai_app` on Android and `com.yourcompany.growaiApp` on iOS. Check `applicationId` in `android/app/build.gradle.kts` and the bundle identifier in Xcode.

The root `.gitignore` leaves both folders out, so each computer makes its own. Use the same name every time. If you start editing the folders by hand, for example for iOS signing, remove those two lines and commit them instead.

## 2. Version

`version: 2.1.0+3` in `pubspec.yaml` is the version people see, then the build number. Raise the build number for every upload to either store. Add the changes to [CHANGELOG.md](../CHANGELOG.md).

## 3. Android

### Upload key

```bash
keytool -genkeypair -v -keystore android/upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
```

Create `android/key.properties`. Paths are relative to `android/`:

```properties
storeFile=upload.jks
storePassword=<password>
keyAlias=upload
keyPassword=<password>
```

Git ignores both files. Keep copies in a password manager. Without `key.properties` a release build is signed with the debug key, which Play refuses. Use Play App Signing, so that a lost upload key can be replaced.

### Build

```bash
flutter build appbundle --release --dart-define=API_URL=https://app.example.com   # for Play
flutter build apk --release --dart-define=API_URL=https://app.example.com         # to install directly
```

The files are `build/app/outputs/bundle/release/app-release.aab` and `build/app/outputs/flutter-apk/app-release.apk`. Without an `https://` address the app only shows a message.

`tool/check-release.sh` prints the permissions and target version of the APK. It expects CI's throwaway certificate (`CN=CI`), so with your own key it stops at the first check.

### Play Store checklist

- [ ] Developer account. A personal account made after 13 November 2023 needs a closed test with 12 people for 14 days in a row ([rule](https://support.google.com/googleplay/android-developer/answer/14151465))
- [ ] Target Android 16 (API 36), required for new apps since 31 August 2026 ([rule](https://support.google.com/googleplay/android-developer/answer/11926878)). The app uses Flutter's default: read `targetSdkVersion` in the output of `aapt2 dump badging`. The emulator test runs API 35
- [ ] 16 KB memory pages ([guide](https://developer.android.com/guide/practices/page-sizes)): `zipalign -c -P 16 -v 4 app-release.apk`. Not checked yet
- [ ] Listing texts, icon, feature graphic, and at least two screenshots ([sizes](https://support.google.com/googleplay/android-developer/answer/9866151))
- [ ] Privacy policy address, support email
- [ ] Data safety form and deletion link (below)
- [ ] Content rating, target audience 18 and over, no ads
- [ ] A demo account for the reviewer, with two-step sign-in off
- [ ] Internal test on real phones, then closed test, then a staged release

## 4. iOS

Needs a Mac. Since 28 April 2026 uploads must be built with Xcode 26 or newer ([notice](https://developer.apple.com/news/upcoming-requirements/?id=04282026a)) †.

1. Join the Apple Developer Program.
2. Register the bundle identifier, then create the app in App Store Connect.
3. Open `ios/Runner.xcworkspace`, choose your team under Signing and Capabilities, and leave automatic signing on. Xcode then makes the certificate and profile.
4. Build: `flutter build ipa --release --dart-define=API_URL=https://app.example.com`
5. Upload `build/ios/ipa/*.ipa` with Apple's Transporter app ([Flutter's guide](https://docs.flutter.dev/deployment/ios)).
6. Test through TestFlight, then submit.

### App Store checklist

- [ ] Name, subtitle, keywords, description, support and privacy addresses
- [ ] Screenshots: one iPhone set at 6.9 or 6.5 inch, and one 13-inch iPad set if the app runs on iPad, which is Flutter's default ([sizes](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/)) †
- [ ] App privacy answers (below)
- [ ] Privacy manifest. `platforms.sh` does not make one for the app itself. The app stores settings through `shared_preferences`, which uses a "required reason" API ([note](https://developer.apple.com/documentation/technotes/tn3183-adding-required-reason-api-entries-to-your-privacy-manifest)) †. Generate the privacy report in Xcode's Organizer and add what is missing
- [ ] Age rating questions, in their form since January 2026 ([notice](https://developer.apple.com/news/upcoming-requirements?id=07242025a)) †
- [ ] Export compliance: `ITSAppUsesNonExemptEncryption` is set to false because the app uses only HTTPS and the system's secure storage. Confirm that this is right for you
- [ ] A demo account and notes for the reviewer
- [ ] Sign in with Apple should not be needed, because the app offers only email and password. That changes if Google sign-in is added

## 5. Test on real devices

Use at least one older and one current Android phone, and one iPhone, with a test account on the real server.

- [ ] Register, sign in, two-step sign-in, sign out, sign in again
- [ ] Close the app for over an hour and open it: still signed in
- [ ] Airplane mode at launch and during use
- [ ] Upload a photo; edit and schedule a post; approve one
- [ ] Turn on reminders, allow them, receive one with the app closed and after a restart, tap it
- [ ] Deny notifications, then try to turn reminders on
- [ ] Large text, dark mode, landscape, screen reader
- [ ] Links that open the web, and the way back
- [ ] Delete a test account

Write the results into [COMPATIBILITY.md](COMPATIBILITY.md).

## Permissions

| Permission | Platform | Why |
|---|---|---|
| Internet | Android | Talks to the GrowAI server |
| Notifications | both | Reminders; asked only when someone turns them on |
| Run at startup | Android | Keeps planned reminders after a restart |
| Vibrate | Android | Added by the notification plugin |
| Photo library text | iOS | Shown if the system asks when choosing a photo |

The app does not ask for location, camera, microphone or contacts, and CI fails if a build does. The final list is the one `aapt2 dump badging` prints for your build.

## Privacy answers

From the code: the app has no analytics, advertising or crash-reporting package. Everything goes to your own GrowAI server over HTTPS. These are proposals; the owner is responsible for the answers.

| Data | Google Play type | Apple type | Why it is sent |
|---|---|---|---|
| Name, email | Personal info | Contact info | Account |
| Account id | User IDs | User ID | Account |
| Posts, notes, plans, prompts, customer records typed in | Other user-generated content | Other user content | The features themselves |
| Photos the person picks | Photos | Photos or videos | Media library |
| Support messages | Other user-generated content | Customer support | Support |
| Tour and lesson progress, activity log | App interactions | Product interaction | Features and security |

- **Purpose:** app functionality and account management. **Tracking:** none. **Linked to the person:** yes.
- **Encrypted in transit:** yes. **Can ask for deletion:** yes.
- **Shared:** Google does not count service providers acting for you, or transfers the person starts ([definitions](https://support.google.com/googleplay/android-developer/answer/10787469)). OpenAI, the host and the email provider should fit the first, and posting to a social platform the second. Check your contracts.
- The password is sent to sign in and is stored only as a hash. The server uses the network address briefly for rate limits.
- Customer records are about other people. The privacy notice must cover them.

## Account deletion

In the app: Settings, Delete account, confirm, type the email. On the web: Settings, Your data. Both act at once. What is removed and what remains is in [SECURITY.md](../../docs/SECURITY.md#export-and-deletion); the Play form asks for this. Apple accepts deletion that starts in the app ([guidance](https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion/)) †.

## Content rating notes

- The app writes marketing text with AI. It makes no images or video. Prompts are checked by OpenAI's moderation service first; results are not checked separately.
- Results are visible to the person's team. Publishing goes through social platforms, and the AI team cannot schedule anything without approval.
- Comments from social platforms can appear in the inbox and may contain anything.
- No gambling, violence, sexual content, or chat between strangers. The privacy page says the service is for adults, so choose 18 and over.
