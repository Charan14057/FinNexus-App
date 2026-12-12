#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
T="$ANDROID_HOME/build-tools/36.0.0"
J="$ANDROID_HOME/platforms/android-36/android.jar"
O=$(mktemp -d)
trap 'rm -rf "$O"' EXIT
npm run build
"$T/aapt2" compile --dir personal/res -o "$O/resources.zip"
"$T/aapt2" link -I "$J" --manifest personal/AndroidManifest.xml -A www -o "$O/app.apk" "$O/resources.zip"
mkdir "$O/classes"
javac --release 11 -cp "$J" -d "$O/classes" personal/*.java
jar cf "$O/code.jar" -C "$O/classes" .
"$T/d8" --min-api 29 --lib "$J" --output "$O" "$O/code.jar"
(cd "$O";zip -q app.apk classes.dex)
"$T/zipalign" -f -p 4 "$O/app.apk" "$O/aligned.apk"
"$T/apksigner" sign --ks "$FN_KEY" --ks-pass "file:$FN_PASSWORD_FILE" --out FinNexus-Personal.apk "$O/aligned.apk"
"$T/apksigner" verify --verbose --print-certs FinNexus-Personal.apk
"$T/aapt2" dump permissions FinNexus-Personal.apk
