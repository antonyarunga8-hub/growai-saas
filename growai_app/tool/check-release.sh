#!/usr/bin/env bash
# Checks what a release build really contains, rather than what the settings say it should.
set -euo pipefail
apk=build/app/outputs/flutter-apk/app-release.apk aab=build/app/outputs/bundle/release/app-release.aab
tools=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)
certs=$("$tools/apksigner" verify --print-certs "$apk")
if echo "$certs" | grep -q "CN=Android Debug"; then echo "Error: signed with the debug key, not yours"; exit 1; fi
jarsigner -verify "$aab" | grep -q "jar verified" || { echo "Error: the bundle is not signed"; exit 1; }
manifest=$("$tools/aapt2" dump xmltree --file AndroidManifest.xml "$apk")
badging=$("$tools/aapt2" dump badging "$apk")
echo "$manifest" | grep -q 'allowBackup.*=false' || { echo "Error: backups are allowed"; exit 1; }
if echo "$manifest" | grep -qE 'usesCleartextTraffic.*=true|debuggable.*=true'; then echo "Error: a debug setting is in the release"; exit 1; fi
echo "$badging" | grep -E "^(package|minSdk|sdkVersion|targetSdkVersion|uses-permission|application-label:)"
# Permissions a reviewer would question must not appear by accident.
if echo "$badging" | grep -E "uses-permission.*(LOCATION|CAMERA|RECORD_AUDIO|READ_CONTACTS|SCHEDULE_EXACT_ALARM|QUERY_ALL_PACKAGES|AD_ID)"; then echo "Error: an unexpected permission was added"; exit 1; fi
ls -l "$apk" "$aab"
