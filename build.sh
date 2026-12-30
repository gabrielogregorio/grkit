#!/usr/bin/env bash
# Builds the APK with the SDK tools only (no Gradle): little RAM, a few seconds.
# Needs Node 24 and "pnpm install" once.
#   ./build.sh            debug APK in build/grkit.apk
#   ./build.sh release    APK without debugging in build/grkit-release.apk, signed with KEYSTORE when it is set
#   ./build.sh install    builds, installs and opens it on the connected phone
#   ./build.sh test       unit tests: JVM and Node, no phone needed
#   ./build.sh e2e [name] end-to-end tests on the connected phone, with GRKit already on screen
#   (emulator: ./scripts/e2e-emulator.sh, the same script the CI runs)
set -euo pipefail
cd "$(dirname "$0")"
MODE=${1:-debug}
SDK=${ANDROID_HOME:-$HOME/Android/Sdk}
TOOLS=$SDK/build-tools/36.0.0
PLATFORM=$SDK/platforms/android-36/android.jar
JAVA_BIN=${JAVA_BIN:-/snap/android-studio/current/jbr/bin}
LIBS=libs/zxing-core-3.5.3.jar
source ./version.env

if [ "$MODE" = e2e ]; then
  exec node scripts/e2e.ts "${2:-}"
fi
if [ "$MODE" = test ]; then
  mkdir -p build/test
  "$JAVA_BIN/javac" -cp "$LIBS" -d build/test src/com/grkit/app/{TripRecorder,SprintTimer,TapPlan,NightPlan,CodeFinder}.java tests/*.java
  "$JAVA_BIN/java" -cp build/test com.grkit.app.TripTest
  "$JAVA_BIN/java" -cp "build/test:$LIBS" com.grkit.app.ToolsTest
  pnpm test
  exit 0
fi

OUTPUT=build/grkit.apk
DEBUG_FLAG=(--debug-mode)
if [ "$MODE" = release ]; then
  OUTPUT=build/grkit-release.apk
  DEBUG_FLAG=()
fi
export KEYSTORE_PASSWORD=${KEYSTORE_PASSWORD:-android}

STAGE=$(mktemp -d build.XXXXXX -p "${TMPDIR:-/tmp}")
mkdir -p build "$STAGE"/{classes,dex,gen}
echo "[1/4] page + resources"
pnpm --silent bundle
"$TOOLS/aapt2" compile --dir res -o "$STAGE/res.zip"
"$TOOLS/aapt2" link -I "$PLATFORM" --manifest AndroidManifest.xml -A assets \
  --version-code "$VERSION_CODE" --version-name "$VERSION_NAME" \
  --java "$STAGE/gen" -o "$STAGE/app.apk" "$STAGE/res.zip" "${DEBUG_FLAG[@]}"
echo "[2/4] java + dex"
mapfile -d '' sources < <(find src "$STAGE/gen" -name '*.java' -print0)
"$JAVA_BIN/javac" --release 11 -nowarn -classpath "$PLATFORM:$LIBS" -d "$STAGE/classes" "${sources[@]}"
mapfile -d '' classes < <(find "$STAGE/classes" -name '*.class' -print0)
"$TOOLS/d8" --release --lib "$PLATFORM" --min-api 29 --output "$STAGE/dex" "${classes[@]}" "$LIBS"
echo "[3/4] package + sign"
(cd "$STAGE/dex" && zip -q ../app.apk classes.dex)
"$TOOLS/zipalign" -f 4 "$STAGE/app.apk" "$STAGE/aligned.apk"
"$TOOLS/apksigner" sign --ks "${KEYSTORE:-$HOME/.android/debug.keystore}" --ks-pass env:KEYSTORE_PASSWORD --key-pass env:KEYSTORE_PASSWORD \
  --out "$OUTPUT" "$STAGE/aligned.apk"
echo "APK: $OUTPUT ($(du -h "$OUTPUT" | cut -f1))"
if [ "$MODE" = install ]; then
  adb get-state >/dev/null 2>&1 || { echo "phone not connected (adb devices)"; exit 1; }
  echo "[4/4] install"
  # Two steps: a single "adb install" drops the USB link of some phones.
  adb push build/grkit.apk /data/local/tmp/grkit.apk
  adb shell pm install --user 0 -r /data/local/tmp/grkit.apk
  adb shell am start -n com.grkit.app/.MainActivity
fi
