#!/usr/bin/env bash
# Starts a virtual phone, installs the package, opens the main screens and fails when the app crashes.
# Usage: scripts/android-smoke.sh <file.apk> <output folder>
set -euo pipefail
apk=$1; out=$2; app=app.wydolni
mkdir -p "$out"
sdk=${ANDROID_HOME:?}; tools=$sdk/cmdline-tools/latest/bin; export PATH=$sdk/platform-tools:$sdk/emulator:$tools:$PATH
# One folder for both tools: avdmanager and the emulator look in different places by default.
export ANDROID_AVD_HOME=${RUNNER_TEMP:-/tmp}/avd; mkdir -p "$ANDROID_AVD_HOME"
image="system-images;android-35;google_apis;x86_64"
set +o pipefail; yes | sdkmanager --install "$image" emulator platform-tools > /dev/null; set -o pipefail
echo no | avdmanager create avd --force --name phone --package "$image" --device pixel_6
emulator -avd phone -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect > "$out/emulator.log" 2>&1 &
trap 'adb emu kill > /dev/null 2>&1 || true' EXIT
pid=$!
for _ in $(seq 1 150); do
  [ "$(adb shell getprop sys.boot_completed 2> /dev/null | tr -d '\r')" = 1 ] && booted=1 && break
  kill -0 $pid 2> /dev/null || break
  sleep 2
done
[ "${booted:-}" = 1 ] || { tail -30 "$out/emulator.log"; echo "::error::the virtual phone did not start"; exit 1; }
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
# The way a person goes: from the first card to the plan screen, by touch.
tap() {
  local spot
  adb shell uiautomator dump /sdcard/ui.xml > /dev/null || true
  spot=$(adb exec-out cat /sdcard/ui.xml | tr '>' '\n' | grep -F "$1" | grep -oE 'bounds="\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]"' | head -1 | grep -oE '[0-9]+' | tr '\n' ' ' || true)
  [ -n "$spot" ] || { echo "::error::no \"$1\" on the screen"; failed=1; return 0; }
  set -- $spot
  adb shell input tap $((($1 + $3) / 2)) $((($2 + $4) / 2))
  sleep 4
}
tap "Ułożyć pierwszy plan"
shot first-plan
tap "Ułóż plan"
shot plan
for path in kalendarz zywienie dziennik starty cele trendy wiecej silownia logowanie; do
  adb shell am start -W -a android.intent.action.VIEW -d "wydolni:///$path" "$app" > /dev/null
  sleep 6
  shot "$path"
done
adb shell cmd uimode night yes
adb shell am start -W -a android.intent.action.VIEW -d "wydolni:///" "$app" > /dev/null
sleep 6
shot start-dark
adb logcat -d > "$out/logcat.txt"
if grep -E "FATAL EXCEPTION|ReactNativeJS.*(Error|Exception)|Fatal signal" "$out/logcat.txt"; then failed=1; fi
exit $failed
