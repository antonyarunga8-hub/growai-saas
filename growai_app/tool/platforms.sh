#!/bin/sh
# Adds the android/ and ios/ folders with the settings this app needs.
# Usage, from growai_app:  sh tool/platforms.sh com.yourcompany
# The name becomes the permanent store identifier, so choose one that you own.
set -eu
[ $# -eq 1 ] || { echo "Usage: sh tool/platforms.sh com.yourcompany" >&2; exit 1; }
[ ! -e android ] && [ ! -e ios ] || { echo "android/ or ios/ already exists" >&2; exit 1; }
[ -e test/widget_test.dart ] && had_test=1 || had_test=0
flutter create . --platforms=android,ios --org "$1" --project-name growai_app
[ "$had_test" = 1 ] || rm -f test/widget_test.dart

main=android/app/src/main/AndroidManifest.xml
grep -q android.permission.INTERNET "$main" || perl -0pi -e 's/(<manifest[^>]*>)/$1\n    <uses-permission android:name="android.permission.INTERNET"\/>/' "$main"
# Sign-in tokens must not be copied into device backups.
perl -0pi -e 's/<application\b/<application\n        android:allowBackup="false"/' "$main"
# Lets a debug build reach a server on this computer without HTTPS.
perl -0pi -e 's/<\/manifest>/    <application android:usesCleartextTraffic="true"\/>\n<\/manifest>/' android/app/src/debug/AndroidManifest.xml
perl -0pi -e 's/<dict>/<dict>\n\t<key>NSPhotoLibraryUsageDescription<\/key>\n\t<string>Choose photos to add to your media library.<\/string>/' ios/Runner/Info.plist

grep -q android.permission.INTERNET "$main" && grep -q 'allowBackup="false"' "$main"
grep -q usesCleartextTraffic android/app/src/debug/AndroidManifest.xml && grep -q NSPhotoLibraryUsageDescription ios/Runner/Info.plist
