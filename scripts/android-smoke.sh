#!/usr/bin/env bash
# Starts a virtual phone, installs the package, opens the main screens and fails when the app crashes.
# Usage: scripts/android-smoke.sh <file.apk> <output folder>
set -euo pipefail
apk=$1; out=$2; app=app.wydolni
mkdir -p "$out"
sdk=${ANDROID_HOME:?}; tools=$sdk/cmdline-tools/latest/bin; export PATH=$sdk/platform-tools:$sdk/emulator:$tools:$PATH
image="system-images;android-35;google_apis;x86_64"
set +o pipefail; yes | sdkmanager --install "$image" emulator platform-tools > /dev/null; set -o pipefail
echo no | avdmanager create avd --force --name phone --package "$image" --device pixel_6
emulator -avd phone -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect > "$out/emulator.log" 2>&1 &
trap 'adb emu kill > /dev/null 2>&1 || true' EXIT
timeout 300 adb wait-for-device shell 'while [ -z "$(getprop sys.boot_completed)" ]; do sleep 2; done'
adb install "$apk"
adb logcat -c
adb shell am start -W -n "$app/.MainActivity"
sleep 25
failed=0
shot() {
  adb exec-out screencap -p > "$out/$1.png"
  adb shell pidof "$app" > /dev/null || { echo "::error::the app is not running on: $1"; failed=1; }
}
shot start
for path in kalendarz zywienie silownia plan starty logowanie; do
  adb shell am start -W -a android.intent.action.VIEW -d "wydolni:///$path" "$app" > /dev/null
  sleep 6
  shot "$path"
done
adb logcat -d > "$out/logcat.txt"
if grep -E "FATAL EXCEPTION|ReactNativeJS.*(Error|Exception)|Fatal signal" "$out/logcat.txt"; then failed=1; fi
exit $failed
