#!/usr/bin/env bash
# Generates the Android project and builds the given Gradle tasks, signed with $RUNNER_TEMP/upload.p12 (alias "upload").
# Needs: KEYSTORE_PASSWORD, VERSION_CODE. Used by .github/workflows/android.yml.
set -euo pipefail
: "${KEYSTORE_PASSWORD:?}" "${VERSION_CODE:?}" "${RUNNER_TEMP:?}"
cd "$(dirname "$0")/../apps/mobile"

# Google Play wants a higher number with every upload.
node -e '
  const fs = require("fs");
  const app = JSON.parse(fs.readFileSync("app.json", "utf8"));
  app.expo.android.versionCode = Number(process.env.VERSION_CODE);
  fs.writeFileSync("app.json", JSON.stringify(app, null, 2) + "\n");
'
CI=1 npx expo prebuild --platform android --no-install
cd android
# All phone architectures by default; the pull request check builds only the one of the virtual phone.
NODE_ENV=production ./gradlew --no-daemon --console=plain \
  "-Dorg.gradle.jvmargs=-Xmx4g -XX:MaxMetaspaceSize=1g" \
  ${ARCHITECTURES:+"-PreactNativeArchitectures=$ARCHITECTURES"} \
  "-Pandroid.injected.signing.store.file=$RUNNER_TEMP/upload.p12" \
  "-Pandroid.injected.signing.store.password=$KEYSTORE_PASSWORD" \
  -Pandroid.injected.signing.key.alias=upload \
  "-Pandroid.injected.signing.key.password=$KEYSTORE_PASSWORD" \
  "${@/#/:app:}"

# The bundle must carry our key, not the public debug key of the template.
aab=app/build/outputs/bundle/release/app-release.aab
fingerprint() { awk '/SHA256:/ && !found { found = $2 } END { print found }'; }
ours=$(keytool -list -v -keystore "$RUNNER_TEMP/upload.p12" -storepass:env KEYSTORE_PASSWORD -alias upload | fingerprint)
built=$(keytool -printcert -jarfile "$aab" | fingerprint)
[ -n "$ours" ] && [ "$ours" = "$built" ] || { echo "::error::the bundle is not signed with the upload key"; exit 1; }
ls -l "$aab"
