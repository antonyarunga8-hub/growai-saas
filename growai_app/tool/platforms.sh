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
gradle=android/app/build.gradle.kts
plist=ios/Runner/Info.plist
delegate=ios/Runner/AppDelegate.swift

# --- Android ---
grep -q android.permission.INTERNET "$main" || perl -0pi -e 's/(<manifest[^>]*>)/$1\n    <uses-permission android:name="android.permission.INTERNET"\/>/' "$main"
# Keeps planned reminders after the phone restarts.
perl -0pi -e 's/(<manifest[^>]*>)/$1\n    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED"\/>/' "$main"
perl -0pi -e 's/android:label="[^"]*"/android:label="GrowAI"/' "$main"
# Sign-in tokens must not be copied into device backups.
perl -0pi -e 's/<application\b/<application\n        android:allowBackup="false"/' "$main"
perl -0pi -e 's/(\s*)<\/application>/$1    <receiver android:exported="false" android:name="com.dexterous.flutterlocalnotifications.ScheduledNotificationReceiver"\/>$1    <receiver android:exported="false" android:name="com.dexterous.flutterlocalnotifications.ScheduledNotificationBootReceiver"><intent-filter><action android:name="android.intent.action.BOOT_COMPLETED"\/><action android:name="android.intent.action.MY_PACKAGE_REPLACED"\/><\/intent-filter><\/receiver>$1<\/application>/' "$main"
# Lets a debug build reach a server on this computer without HTTPS.
perl -0pi -e 's/<\/manifest>/    <application android:usesCleartextTraffic="true"\/>\n<\/manifest>/' android/app/src/debug/AndroidManifest.xml
cp brand/ic_stat_growai.xml android/app/src/main/res/drawable/
printf '%s\n' '-keep class com.dexterous.** { *; }' > android/app/proguard-rules.pro
mkdir -p android/app/src/main/res/raw
printf '%s\n' '<?xml version="1.0" encoding="utf-8"?>' '<resources xmlns:tools="http://schemas.android.com/tools" tools:keep="@drawable/ic_stat_growai"/>' > android/app/src/main/res/raw/keep.xml
# Signed with your upload key when android/key.properties exists; otherwise with the debug key, which stores refuse.
perl -0pi -e 's/\A/import java.util.Properties\n\n/; s/(compileOptions \{)/$1\n        isCoreLibraryDesugaringEnabled = true/; s/\nandroid \{/\nval keyFile = rootProject.file("key.properties")\nval keys = Properties().apply { if (keyFile.exists()) keyFile.inputStream().use { load(it) } }\n\nandroid {/; s/\n    buildTypes \{/\n    signingConfigs {\n        if (keyFile.exists()) create("release") {\n            storeFile = rootProject.file(keys.getProperty("storeFile"))\n            storePassword = keys.getProperty("storePassword")\n            keyAlias = keys.getProperty("keyAlias")\n            keyPassword = keys.getProperty("keyPassword")\n        }\n    }\n\n    buildTypes {/; s/signingConfig = signingConfigs.getByName\("debug"\)/signingConfig = signingConfigs.getByName(if (keyFile.exists()) "release" else "debug")/' "$gradle"
printf '\ndependencies {\n    coreLibraryDesugaring("com.android.tools:desugar_jdk_libs:2.1.4")\n}\n' >> "$gradle"

# --- iOS ---
perl -0pi -e 's/<dict>/<dict>\n\t<key>NSPhotoLibraryUsageDescription<\/key>\n\t<string>Choose photos to add to your media library.<\/string>\n\t<key>ITSAppUsesNonExemptEncryption<\/key>\n\t<false\/>/; s/(<key>CFBundleDisplayName<\/key>\s*<string>)[^<]*/$1GrowAI/' "$plist"
# Shows reminders while the app is open, and passes taps on them to the app.
perl -0pi -e 's/import UIKit\n/import UIKit\nimport UserNotifications\n/; s/(\n\s*)(return super\.application\(application, didFinishLaunchingWithOptions)/$1UNUserNotificationCenter.current().delegate = self as? UNUserNotificationCenterDelegate$1$2/' "$delegate"

# --- Icons and launch screens ---
dart run flutter_launcher_icons
dart run flutter_native_splash:create

# Fail here rather than ship an app with a setting missing.
need() { grep -q "$1" "$2" || { echo "Missing '$1' in $2" >&2; exit 1; }; }
need android.permission.INTERNET "$main"; need 'allowBackup="false"' "$main"; need ScheduledNotificationBootReceiver "$main"; need 'label="GrowAI"' "$main"
need usesCleartextTraffic android/app/src/debug/AndroidManifest.xml
need isCoreLibraryDesugaringEnabled "$gradle"; need 'create("release")' "$gradle"; need 'exists()) "release"' "$gradle"
need NSPhotoLibraryUsageDescription "$plist"; need ITSAppUsesNonExemptEncryption "$plist"; need '<string>GrowAI</string>' "$plist"
need UNUserNotificationCenter "$delegate"
