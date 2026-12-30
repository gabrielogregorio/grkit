#!/usr/bin/env bash
# Installs build/grkit.apk on a running emulator and runs the end-to-end test. Same script here and in the CI.
set -euo pipefail
cd "$(dirname "$0")/.."
export ANDROID_SERIAL=${ANDROID_SERIAL:-emulator-5554}
APP=com.grkit.app
OUT=build/e2e
mkdir -p "$OUT"
[ "$(adb shell getprop ro.kernel.qemu | tr -d '\r')" = 1 ] || { echo "$ANDROID_SERIAL is not an emulator"; exit 1; }
adb install -r build/grkit.apk
for permission in CAMERA RECORD_AUDIO ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION ACTIVITY_RECOGNITION; do
  adb shell pm grant "$APP" "android.permission.$permission"
done
adb shell pm grant "$APP" android.permission.POST_NOTIFICATIONS 2>/dev/null || true # since Android 13
# "System UI isn't responding" covers the app on a slow runner.
adb shell settings put global hide_error_dialogs 1
adb shell settings put secure enabled_accessibility_services "$APP/$APP.TapService"
adb shell input keyevent KEYCODE_WAKEUP
adb shell wm dismiss-keyguard
adb shell am start -W -n "$APP/.MainActivity"
for _ in $(seq 60); do
  pid=$(adb shell pidof "$APP" | tr -d '\r' || true)
  [ -n "$pid" ] && grep -q "webview_devtools_remote_$pid" < <(adb shell cat /proc/net/unix) && break
  sleep 1
done
grep -m1 versionName < <(adb shell dumpsys package com.google.android.webview) || true
if ! node scripts/e2e.ts "$@"; then
  adb exec-out screencap -p > "$OUT/screen.png" || true
  adb logcat -d > "$OUT/logcat.txt" || true
  adb logcat -d -b crash > "$OUT/crash.txt" || true
  exit 1
fi
