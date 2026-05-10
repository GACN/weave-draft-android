#!/data/data/com.termux/files/usr/bin/sh
set -eu

ROOT="$(cd "$(dirname "$0")" && pwd)"
WEB="$ROOT/web"
ANDROID="$ROOT/android/app"
BUILD="$ROOT/build"
RELEASE="$ROOT/release"
ANDROID_JAR="${ANDROID_JAR:-/data/data/com.termux/files/home/WeatherWorldApp/sdk/android-9/android.jar}"
KEYSTORE="$BUILD/debug.keystore"

rm -rf "$BUILD"
mkdir -p "$BUILD/classes" "$BUILD/gen" "$BUILD/compiled_res" "$RELEASE"

python3 - <<PY
from pathlib import Path
root=Path('$ROOT')
html=(root/'web/index.html').read_text()
css=(root/'web/styles.css').read_text()
js=(root/'web/app.js').read_text()
html=html.replace('  <link rel="stylesheet" href="styles.css" />', '  <style>\\n'+css+'\\n  </style>')
html=html.replace('  <script src="app.js"></script>', '  <script>\\n'+js+'\\n  </script>')
(root/'web/织构设计器-单文件版.html').write_text(html)
(root/'android/app/assets/index.html').write_text(html)
PY

javac -source 8 -target 8 -bootclasspath "$ANDROID_JAR" \
  -d "$BUILD/classes" \
  "$ANDROID/src/com/codex/weavedesigner/MainActivity.java"

(cd "$BUILD/classes" && dx --dex --output="$BUILD/classes.dex" com/codex/weavedesigner/*.class)

aapt2 compile --dir "$ANDROID/res" -o "$BUILD/compiled_res"
aapt2 link \
  -o "$BUILD/unsigned.apk" \
  --manifest "$ANDROID/AndroidManifest.xml" \
  -I "$ANDROID_JAR" \
  -A "$ANDROID/assets" \
  --java "$BUILD/gen" \
  --min-sdk-version 23 \
  --target-sdk-version 28 \
  --version-code 6 \
  --version-name 0.6 \
  "$BUILD/compiled_res"/*.flat

(cd "$BUILD" && zip -q unsigned.apk classes.dex)
zipalign -f 4 "$BUILD/unsigned.apk" "$BUILD/aligned.apk"

if [ ! -f "$KEYSTORE" ]; then
  keytool -genkeypair \
    -keystore "$KEYSTORE" \
    -storepass android \
    -keypass android \
    -alias debugkey \
    -keyalg RSA \
    -keysize 2048 \
    -validity 10000 \
    -dname "CN=WeaveDraft,O=OpenSource,C=CN" >/dev/null 2>&1
fi

apksigner sign \
  --min-sdk-version 23 \
  --ks "$KEYSTORE" \
  --ks-key-alias debugkey \
  --ks-pass pass:android \
  --key-pass pass:android \
  --out "$RELEASE/织构设计器-v0.6.apk" \
  "$BUILD/aligned.apk"

cp "$WEB/织构设计器-单文件版.html" "$RELEASE/织构设计器-单文件版.html"
apksigner verify --min-sdk-version 23 --verbose "$RELEASE/织构设计器-v0.6.apk"
echo "Built: $RELEASE/织构设计器-v0.6.apk"
