# Device compatibility

What has been tried, as of version 2.1.0 (build 3), 29 December 2026. **No physical device has been tested.**

| Status | Meaning |
|---|---|
| `tested in CI on emulator/simulator` | `integration_test` drives the whole app there against a real local server |
| `tested by layout test at that size` | `test/app_test.dart` opens the menu and a CRM form at that size; overflow fails the test |
| `compiled only` | CI builds it and nothing runs it |
| `not tested` | Nothing |

The Android rows passed in GitHub Actions for commit `08f7236`. The iPhone simulator run was incomplete and the iOS release build had no result: see the [completion matrix](../../docs/COMPLETION_MATRIX.md#evidence) for the newest state.

| Device or setting | Status | Where |
|---|---|---|
| Android 15 (API 35), Pixel 7 emulator, x86_64, debug build | `tested in CI on emulator/simulator` | `.github/workflows/evidence.yml` |
| Newest iPhone Pro simulator on the CI computer | `tested in CI on emulator/simulator` | `.github/workflows/evidence.yml` |
| Dark mode, on those two | `tested in CI on emulator/simulator` | `integration_test` |
| Small phone, 320 × 568, text at 160% | `tested by layout test at that size` | `test/app_test.dart` |
| Tablet, 1024 × 1366 | `tested by layout test at that size` | `test/app_test.dart` |
| Android release APK and app bundle, signed with a throwaway key | `compiled only` | `.github/workflows/ci.yml` |
| iOS release build, unsigned | `compiled only` | `.github/workflows/ci.yml` |
| Android 16 (API 36) | `not tested` | |
| Android 14 and older, down to Flutter's minimum | `not tested` | |
| Phones with 16 KB memory pages | `not tested` | |
| Any physical Android phone | `not tested` | |
| Any physical iPhone | `not tested` | |
| Older iOS versions, small iPhones | `not tested` | |
| iPad or Android tablet, running the app | `not tested` | |
| Foldables, landscape, split screen | `not tested` | |
| TalkBack and VoiceOver | `not tested` | |
| Right-to-left languages (the app is in English only) | `not tested` | |
| Reminders arriving on a phone, also after a restart | `not tested` | |

The layout tests cover two screens, not all of them. CI uses the newest stable Flutter, so versions can differ between runs.

After a test on a real device, add a row with the model, system version, app build, date and result, and add a status for it above.
