#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")"
T=${TOOLCHAIN:-../home004/toolchain}
A="$T/platform/android-35/android.jar"
BT="$T/build/android-15"
OUT=android-build
mkdir -p "$OUT/classes" "$OUT/dex"
python3 build.py
cp THINKING-POND-002.html android/assets/pond.html
"$BT/aapt2" link -I "$A" --manifest android/AndroidManifest.xml -A android/assets -o "$OUT/base.apk" --min-sdk-version 26 --target-sdk-version 34
java -jar "$T/ecj.jar" -source 8 -target 8 -proc:none -bootclasspath "$A:$BT/core-lambda-stubs.jar" -d "$OUT/classes" $(find android/java -name '*.java')
"$BT/d8" --lib "$A" --min-api 26 --output "$OUT/dex" $(find "$OUT/classes" -name '*.class')
python3 - <<'PY'
import zipfile
from pathlib import Path
p=Path('android-build')
with zipfile.ZipFile(p/'base.apk') as src,zipfile.ZipFile(p/'unsigned.apk','w') as dst:
 for info in src.infolist():dst.writestr(info,src.read(info))
 for f in (p/'dex').glob('*.dex'):dst.write(f,f.name,compress_type=zipfile.ZIP_DEFLATED)
PY
"$BT/zipalign" -f 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"
# This is a new standalone app, not a Home update. For your own rebuild, provide your own signing key.
: "${POND_KEY:?Set POND_KEY to an existing signing keystore}"
: "${POND_KEY_PASS:?Set POND_KEY_PASS}"
"$BT/apksigner" sign --ks "$POND_KEY" --ks-key-alias pond --ks-pass env:POND_KEY_PASS --key-pass env:POND_KEY_PASS --out THINKING-POND-002.apk "$OUT/aligned.apk"
"$BT/apksigner" verify --verbose --print-certs THINKING-POND-002.apk
"$BT/aapt2" dump badging THINKING-POND-002.apk | head -20
