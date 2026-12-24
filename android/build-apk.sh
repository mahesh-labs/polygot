#!/usr/bin/env bash
set -euo pipefail

FLAVOR="${FLAVOR:-standard}"
UNSIGNED="${UNSIGNED:-0}"

for arg in "$@"; do
  case "$arg" in
    --fdroid|--foss)
      FLAVOR="fdroid"
      ;;
    --playstore|--play|--aab)
      FLAVOR="playstore"
      ;;
    --standard)
      FLAVOR="standard"
      ;;
    --unsigned)
      UNSIGNED="1"
      ;;
    -h|--help)
      echo "Usage: $0 [--standard | --fdroid | --playstore] [--unsigned]"
      echo "  --standard   Default GitHub build (with GMS Sign-In & direct in-app updater -> .apk)"
      echo "  --playstore  Google Play Store build (GMS Sign-In, zero REQUEST_INSTALL_PACKAGES -> signed .aab)"
      echo "  --fdroid     Pure FOSS offline build (zero GMS, zero REQUEST_INSTALL_PACKAGES -> .apk)"
      echo "  --unsigned   Skip signing (for F-Droid buildserver signing)"
      exit 0
      ;;
    *)
      echo "Unknown option: $arg" >&2
      exit 1
      ;;
  esac
done

PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
ANDROID_DIR="$PROJECT_DIR/android"
BUILD_DIR="$ANDROID_DIR/build"
LIBS_DIR="$ANDROID_DIR/libs"
VERSION_NAME="${APP_VERSION:-0.2.20-beta}"

SDK_DIR="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-/home/mahesh/Android/Sdk}}"
if [ ! -d "$SDK_DIR" ]; then
  echo "Android SDK not found at $SDK_DIR (set ANDROID_HOME or ANDROID_SDK_ROOT)." >&2
  exit 1
fi

# Auto-detect highest installed build-tools & stable platform android.jar
BUILD_TOOLS="${ANDROID_BUILD_TOOLS:-$(ls -d "$SDK_DIR"/build-tools/* 2>/dev/null | sort -V | tail -n 1)}"
if [ -z "$BUILD_TOOLS" ] || [ ! -x "$BUILD_TOOLS/aapt2" ]; then
  echo "Android build-tools (aapt2/d8/zipalign) not found in $SDK_DIR/build-tools" >&2
  exit 1
fi

if [ -n "${ANDROID_PLATFORM_JAR:-}" ]; then
  PLATFORM_JAR="$ANDROID_PLATFORM_JAR"
else
  # Prefer highest stable numeric platform (android-36, android-35, android-34...)
  PLATFORM_JAR="$(ls -d "$SDK_DIR"/platforms/android-[0-9]*/android.jar 2>/dev/null | grep -E '/android-[0-9]+/android\.jar$' | sort -V | tail -n 1 || true)"
  if [ -z "$PLATFORM_JAR" ]; then
    PLATFORM_JAR="$(ls -d "$SDK_DIR"/platforms/android-*/android.jar 2>/dev/null | sort -V | tail -n 1 || true)"
  fi
fi
if [ -z "$PLATFORM_JAR" ] || [ ! -f "$PLATFORM_JAR" ]; then
  echo "Android platform android.jar not found in $SDK_DIR/platforms" >&2
  exit 1
fi

if [ -n "${JAVA_HOME:-}" ] && [ -x "$JAVA_HOME/bin/javac" ]; then
  JAVAC_BIN="$JAVA_HOME/bin/javac"
  JAVA_BIN="$JAVA_HOME/bin/java"
  KEYTOOL_BIN="$JAVA_HOME/bin/keytool"
  JARSIGNER_BIN="$JAVA_HOME/bin/jarsigner"
elif command -v javac >/dev/null 2>&1; then
  JAVAC_BIN="$(command -v javac)"
  JAVA_BIN="$(command -v java || true)"
  KEYTOOL_BIN="$(command -v keytool || true)"
  JARSIGNER_BIN="$(command -v jarsigner || true)"
elif [ -x "/home/mahesh/Applications/android-studio/jbr/bin/javac" ]; then
  export JAVA_HOME="/home/mahesh/Applications/android-studio/jbr"
  JAVAC_BIN="$JAVA_HOME/bin/javac"
  JAVA_BIN="$JAVA_HOME/bin/java"
  KEYTOOL_BIN="$JAVA_HOME/bin/keytool"
  JARSIGNER_BIN="$JAVA_HOME/bin/jarsigner"
else
  echo "javac not found. Install JDK 17+ or set JAVA_HOME." >&2
  exit 1
fi

export PATH="$(dirname "$JAVAC_BIN"):$BUILD_TOOLS:$SDK_DIR/platform-tools:$PATH"

echo "→ Building Polygot Android APK (flavor=$FLAVOR, version=$VERSION_NAME, unsigned=$UNSIGNED)"
echo "  SDK: $PLATFORM_JAR | build-tools: $(basename "$BUILD_TOOLS")"

rm -rf "$BUILD_DIR"
mkdir -p "$BUILD_DIR/gen" "$BUILD_DIR/classes" "$BUILD_DIR/dex" "$BUILD_DIR/res_flat" "$BUILD_DIR/assets/www" "$BUILD_DIR/out"

# 1. Bundle all web/course/icon assets into assets/www/
cp "$PROJECT_DIR/index.html" "$PROJECT_DIR/privacy.html" "$PROJECT_DIR/styles.css" "$PROJECT_DIR/app.js" "$PROJECT_DIR/manifest.webmanifest" "$BUILD_DIR/assets/www/"
cp -r "$PROJECT_DIR/src" "$BUILD_DIR/assets/www/"
cp -r "$PROJECT_DIR/courses" "$BUILD_DIR/assets/www/"
cp -r "$PROJECT_DIR/assets" "$BUILD_DIR/assets/www/"
if [ -d "$PROJECT_DIR/vendor" ]; then cp -r "$PROJECT_DIR/vendor" "$BUILD_DIR/assets/www/"; fi

MANIFEST_PATH="$ANDROID_DIR/AndroidManifest.xml"
RES_ZIPS=()
LIB_JARS=()
EXTRA_PKGS_ARGS=()

if [ "$FLAVOR" = "fdroid" ]; then
  # Pure FOSS / F-Droid flavor:
  # - Zero proprietary Google Play Services libraries or network downloads during build
  # - Strip REQUEST_INSTALL_PACKAGES, GMS entries, and background GitHub APK update job
  # - Remove external Google Fonts link (Android ships built-in Noto fonts for all scripts)
  # - Mark runtime distribution as 'fdroid'
  MANIFEST_PATH="$BUILD_DIR/AndroidManifest.xml"
  python3 - "$ANDROID_DIR/AndroidManifest.xml" "$MANIFEST_PATH" "$BUILD_DIR/assets/www/index.html" <<'PY'
import re, sys

src_manifest, dst_manifest, index_html = sys.argv[1], sys.argv[2], sys.argv[3]

m = open(src_manifest, encoding='utf-8').read()
# Remove REQUEST_INSTALL_PACKAGES permission
m = re.sub(r'\s*<uses-permission\s+android:name="android\.permission\.REQUEST_INSTALL_PACKAGES"\s*/>\s*', '\n', m)
# Remove GMS package query
m = re.sub(r'\s*<package\s+android:name="com\.google\.android\.gms"\s*/>\s*', '\n', m)
# Remove GMS version meta-data
m = re.sub(r'\s*<meta-data\s+android:name="com\.google\.android\.gms\.version"[^>]*/>\s*', '\n', m, flags=re.S)
# Remove GMS activities
m = re.sub(r'\s*<activity\s+android:name="com\.google\.android\.gms\.[^"]+"[^>]*/>\s*', '\n', m, flags=re.S)
# Remove background GitHub UpdateCheckJobService
m = re.sub(r'\s*<service\s+android:name="\.UpdateCheckJobService"[^>]*/>\s*', '\n', m, flags=re.S)
open(dst_manifest, 'w', encoding='utf-8').write(m)

h = open(index_html, encoding='utf-8').read()
# Strip external Google Fonts preconnect & stylesheet tags for 100% offline/tracker-free FOSS build
h = re.sub(r'\s*<link[^>]+fonts\.(?:googleapis|gstatic)\.com[^>]*>\s*', '\n', h, flags=re.I)
# Inject runtime FOSS distribution marker before </head>
marker = '  <script>window.__POLYGOT_DISTRIBUTION__ = "fdroid";</script>\n</head>'
if '__POLYGOT_DISTRIBUTION__' not in h and '</head>' in h:
    h = h.replace('</head>', marker, 1)
open(index_html, 'w', encoding='utf-8').write(h)
print("Prepared pure FOSS manifest & index.html for F-Droid flavor.")
PY
else
  # Standard or Play Store flavor: ensure Google Play Services Auth libraries are present (cached in android/libs/)
  if [ "$FLAVOR" = "playstore" ]; then
    # Google Play Store policy compliance:
    # - Keep GMS Sign-In & Drive backup
    # - Strip REQUEST_INSTALL_PACKAGES and background GitHub APK UpdateCheckJobService
    # - Mark runtime distribution as 'playstore'
    MANIFEST_PATH="$BUILD_DIR/AndroidManifest.xml"
    python3 - "$ANDROID_DIR/AndroidManifest.xml" "$MANIFEST_PATH" "$BUILD_DIR/assets/www/index.html" <<'PY'
import re, sys

src_manifest, dst_manifest, index_html = sys.argv[1], sys.argv[2], sys.argv[3]

m = open(src_manifest, encoding='utf-8').read()
m = re.sub(r'\s*<uses-permission\s+android:name="android\.permission\.REQUEST_INSTALL_PACKAGES"\s*/>\s*', '\n', m)
m = re.sub(r'\s*<service\s+android:name="\.UpdateCheckJobService"[^>]*/>\s*', '\n', m, flags=re.S)
open(dst_manifest, 'w', encoding='utf-8').write(m)

h = open(index_html, encoding='utf-8').read()
marker = '  <script>window.__POLYGOT_DISTRIBUTION__ = "playstore";</script>\n</head>'
if '__POLYGOT_DISTRIBUTION__' not in h and '</head>' in h:
    h = h.replace('</head>', marker, 1)
open(index_html, 'w', encoding='utf-8').write(h)
print("Prepared Google Play compliant manifest (0 REQUEST_INSTALL_PACKAGES) & index.html.")
PY
  fi

  if [ ! -d "$LIBS_DIR/jars" ] || [ -z "$(ls -A "$LIBS_DIR/jars" 2>/dev/null)" ]; then
    python3 "$ANDROID_DIR/fetch-gms-deps.py" "$LIBS_DIR"
  fi

  for lib_res in "$LIBS_DIR"/res/com.google.android.gms_play-services-basement_* \
                 "$LIBS_DIR"/res/com.google.android.gms_play-services-base_* \
                 "$LIBS_DIR"/res/com.google.android.gms_play-services-auth_*; do
    if [ -d "$lib_res" ]; then
      base="$(basename "$lib_res")"
      "$BUILD_TOOLS/aapt2" compile --dir "$lib_res" -o "$BUILD_DIR/res_flat/${base}.zip"
      RES_ZIPS+=("$BUILD_DIR/res_flat/${base}.zip")
    fi
  done

  EXTRA_PKGS_ARGS=(--extra-packages com.google.android.gms.common:com.google.android.gms.base:com.google.android.gms.auth.api)

  # Collect required GMS + AndroidX Java library JARs (skip unused Kotlin/Coroutines/FIDO/SMS-Retriever bloat)
  for jf in "$LIBS_DIR"/jars/*.jar; do
    bn="$(basename "$jf")"
    case "$bn" in
      org.jetbrains.kotlin* | org.jetbrains.kotlinx* | androidx.core_core-ktx* | com.google.android.gms_play-services-fido* | com.google.android.gms_play-services-auth-api-phone*)
        continue
        ;;
      *)
        LIB_JARS+=("$jf")
        ;;
    esac
  done
fi

# 2. Compile app Android XML resources with aapt2
"$BUILD_TOOLS/aapt2" compile --dir "$ANDROID_DIR/res" -o "$BUILD_DIR/res_flat/app_resources.zip"
RES_ZIPS+=("$BUILD_DIR/res_flat/app_resources.zip")

# 3. Link resources & package assets + generate R.java
LINK_FMT_ARGS=()
if [ "$FLAVOR" = "playstore" ]; then
  LINK_FMT_ARGS=(--proto-format)
fi

"$BUILD_TOOLS/aapt2" link \
  -I "$PLATFORM_JAR" \
  --manifest "$MANIFEST_PATH" \
  --auto-add-overlay \
  "${LINK_FMT_ARGS[@]}" \
  "${EXTRA_PKGS_ARGS[@]}" \
  --java "$BUILD_DIR/gen" \
  -A "$BUILD_DIR/assets" \
  -o "$BUILD_DIR/unaligned.apk" \
  "${RES_ZIPS[@]}"

CLASSPATH="$PLATFORM_JAR"
for jf in "${LIB_JARS[@]}"; do
  CLASSPATH="${CLASSPATH}:${jf}"
done

# 4. Compile Java sources (shared app sources + active flavor FlavorHelper + generated R.java)
JAVA_SRCS=()
while IFS= read -r -d '' f; do JAVA_SRCS+=("$f"); done < <(find "$BUILD_DIR/gen" -name "R.java" -print0)
while IFS= read -r -d '' f; do JAVA_SRCS+=("$f"); done < <(find "$ANDROID_DIR/src" -name "*.java" -print0)
while IFS= read -r -d '' f; do JAVA_SRCS+=("$f"); done < <(find "$ANDROID_DIR/flavors/$FLAVOR" -name "*.java" -print0)

"$JAVAC_BIN" \
  --release 11 \
  -g:none \
  -classpath "$CLASSPATH" \
  -d "$BUILD_DIR/classes" \
  "${JAVA_SRCS[@]}"

# 5. Convert .class files (+ optional flavor JARs) to release Dalvik DEX bytecode with d8
CLASS_FILES=()
while IFS= read -r -d '' f; do CLASS_FILES+=("$f"); done < <(find "$BUILD_DIR/classes" -name "*.class" -print0)
"$BUILD_TOOLS/d8" --release --min-api 24 --lib "$PLATFORM_JAR" --output "$BUILD_DIR/dex" "${CLASS_FILES[@]}" "${LIB_JARS[@]}"

# 6. Package output (.aab for Google Play Store, .apk for Standard & F-Droid)
KEYSTORE="${RELEASE_KEYSTORE:-$ANDROID_DIR/release.keystore}"
KEY_ALIAS="${RELEASE_KEY_ALIAS:-openlingo-release}"
KEY_PASS="${RELEASE_STORE_PASS:-openlingo-release-key}"

if [ "$FLAVOR" = "playstore" ]; then
  BUNDLETOOL_JAR="${BUNDLETOOL_JAR:-$LIBS_DIR/bundletool-all.jar}"
  if [ ! -f "$BUNDLETOOL_JAR" ]; then
    echo "→ Downloading official Google bundletool-all-1.17.2.jar into $BUNDLETOOL_JAR..."
    mkdir -p "$LIBS_DIR"
    curl -fSL "https://github.com/google/bundletool/releases/download/1.17.2/bundletool-all-1.17.2.jar" -o "$BUNDLETOOL_JAR"
  fi

  # Repack proto-format linked APK + classes*.dex into bundletool base.zip module structure
  python3 - "$BUILD_DIR/unaligned.apk" "$BUILD_DIR/dex" "$BUILD_DIR/base.zip" <<'PY'
import glob, os, sys, zipfile

proto_apk, dex_dir, out_zip = sys.argv[1], sys.argv[2], sys.argv[3]
dex_files = sorted(glob.glob(os.path.join(dex_dir, 'classes*.dex')))
if not dex_files:
    raise SystemExit("No classes*.dex produced by d8!")

with zipfile.ZipFile(proto_apk, 'r') as zin, zipfile.ZipFile(out_zip, 'w', compression=zipfile.ZIP_DEFLATED) as zout:
    for item in zin.infolist():
        data = zin.read(item.filename)
        if item.filename == 'AndroidManifest.xml':
            dest = 'manifest/AndroidManifest.xml'
        else:
            dest = item.filename
        info = zipfile.ZipInfo(dest, date_time=(2026, 1, 1, 0, 0, 0))
        info.compress_type = zipfile.ZIP_DEFLATED
        zout.writestr(info, data)
    for df in dex_files:
        info = zipfile.ZipInfo('dex/' + os.path.basename(df), date_time=(2026, 1, 1, 0, 0, 0))
        info.compress_type = zipfile.ZIP_DEFLATED
        with open(df, 'rb') as f:
            zout.writestr(info, f.read())

print(f"Prepared base.zip module with {len(dex_files)} DEX file(s).")
PY

  UNSIGNED_AAB="$BUILD_DIR/out/Polygot-v${VERSION_NAME}-playstore-unsigned.aab"
  "$JAVA_BIN" -jar "$BUNDLETOOL_JAR" build-bundle --modules="$BUILD_DIR/base.zip" --output="$UNSIGNED_AAB"
  "$JAVA_BIN" -jar "$BUNDLETOOL_JAR" validate --bundle="$UNSIGNED_AAB"

  if [ "$UNSIGNED" = "1" ]; then
    echo "✓ Built unsigned AAB: $UNSIGNED_AAB"
    ls -lh "$UNSIGNED_AAB"
    exit 0
  fi

  if [ ! -f "$KEYSTORE" ]; then
    "$KEYTOOL_BIN" -genkeypair -v \
      -keystore "$KEYSTORE" \
      -storepass "$KEY_PASS" -keypass "$KEY_PASS" \
      -alias "$KEY_ALIAS" \
      -keyalg RSA -keysize 4096 -validity 10000 \
      -dname "CN=Polygot Release,O=Polygot,C=IN" >/dev/null 2>&1
  fi

  FINAL_AAB="$BUILD_DIR/out/Polygot-v${VERSION_NAME}-playstore.aab"
  cp "$UNSIGNED_AAB" "$FINAL_AAB"
  "$JARSIGNER_BIN" -sigalg SHA256withRSA -digestalg SHA-256 \
    -keystore "$KEYSTORE" \
    -storepass "$KEY_PASS" \
    -keypass "$KEY_PASS" \
    "$FINAL_AAB" "$KEY_ALIAS"
  "$JARSIGNER_BIN" -verify "$FINAL_AAB"
  rm -f "$UNSIGNED_AAB"
  echo "✓ Built & validated signed Google Play App Bundle: $FINAL_AAB"
  ls -lh "$FINAL_AAB"
  exit 0
fi

# Inject all generated classes*.dex files into APK (deterministic timestamp for reproducible builds)
python3 - "$BUILD_DIR/unaligned.apk" "$BUILD_DIR/dex" <<'PY'
import glob, os, sys, zipfile
apk_path, dex_dir = sys.argv[1], sys.argv[2]
dex_files = sorted(glob.glob(os.path.join(dex_dir, 'classes*.dex')))
if not dex_files:
    raise SystemExit("No classes*.dex produced by d8!")
with zipfile.ZipFile(apk_path, 'a', compression=zipfile.ZIP_DEFLATED) as zf:
    for df in dex_files:
        info = zipfile.ZipInfo(os.path.basename(df), date_time=(2026, 1, 1, 0, 0, 0))
        info.compress_type = zipfile.ZIP_DEFLATED
        with open(df, 'rb') as f:
            zf.writestr(info, f.read())
print(f"Packaged {len(dex_files)} DEX file(s): {[os.path.basename(d) for d in dex_files]}")
PY

# 7. Zipalign APK
"$BUILD_TOOLS/zipalign" -f -p 4 "$BUILD_DIR/unaligned.apk" "$BUILD_DIR/aligned.apk"

SUFFIX=""
if [ "$FLAVOR" = "fdroid" ]; then
  SUFFIX="-fdroid"
fi

if [ "$UNSIGNED" = "1" ]; then
  FINAL_APK="$BUILD_DIR/out/Polygot-v${VERSION_NAME}${SUFFIX}-unsigned.apk"
  cp "$BUILD_DIR/aligned.apk" "$FINAL_APK"
  echo "✓ Built unsigned APK: $FINAL_APK"
  ls -lh "$FINAL_APK"
  exit 0
fi

# 8. Sign release APK with local private release keystore (gitignored; back up safely!)
if [ ! -f "$KEYSTORE" ]; then
  "$KEYTOOL_BIN" -genkeypair -v \
    -keystore "$KEYSTORE" \
    -storepass "$KEY_PASS" -keypass "$KEY_PASS" \
    -alias "$KEY_ALIAS" \
    -keyalg RSA -keysize 4096 -validity 10000 \
    -dname "CN=Polygot Release,O=Polygot,C=IN" >/dev/null 2>&1
fi

FINAL_APK="$BUILD_DIR/out/Polygot-v${VERSION_NAME}${SUFFIX}.apk"
"$BUILD_TOOLS/apksigner" sign \
  --ks "$KEYSTORE" \
  --ks-pass "pass:$KEY_PASS" \
  --key-pass "pass:$KEY_PASS" \
  --ks-key-alias "$KEY_ALIAS" \
  --out "$FINAL_APK" \
  "$BUILD_DIR/aligned.apk"

"$BUILD_TOOLS/apksigner" verify --print-certs "$FINAL_APK"
ls -lh "$FINAL_APK"
