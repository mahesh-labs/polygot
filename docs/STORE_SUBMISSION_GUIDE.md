# Polygot — Multi-Store Submission Guide

This guide covers the packaging and submission process for expanding Polygot beyond Google Play & GitHub Releases.

---

## 1. Google Play Store
- **Artifact:** `android/build/out/Polygot-vX.Y.Z-beta-playstore.aab`
- **Package ID:** `org.polygot.app`
- **Checklist:**
  1. Increment `android:versionCode` and `android:versionName` in `android/AndroidManifest.xml`.
  2. Build AAB via `bash android/build-apk.sh --playstore`.
  3. Upload to **Closed Testing** (or **Production**) in Play Console.
  4. Verify Android Vitals memory/DEX rules (deadline Feb 15, 2027) and policy status.

---

## 2. F-Droid & OpenAPK
- **Artifact:** `android/build/out/Polygot-vX.Y.Z-beta-fdroid.apk`
- **Key requirement:** Zero Google Play Services, zero trackers, zero `REQUEST_INSTALL_PACKAGES` permission, pure FOSS offline build.
- **Metadata:** Keep `fastlane/metadata/android/en-US/` updated (title, descriptions, icon, feature graphic, phone/tablet screenshots, changelog).
- **Build command:** `bash android/build-apk.sh --fdroid`

---

## 3. IzzyOnDroid Status Note (`#1048`)
- **URL:** `https://codeberg.org/IzzyOnDroid/repodata/issues/1048`
- **Current status:** Closed as `status/declined` on **2026-12-20** by `machiav3lli` (0 comments).
- **Labels:** `app-request`, `llm/substantial`, `needs/llm-check`, `status/declined`.
- **Root cause:** The submission accurately disclosed substantial AI assistance (`llm/substantial`), and the checkbox *"The human developer(s) ran manual tests and manually verified all changes"* was left unchecked.
- **Next step:** Prioritize **F-Droid**, **OpenAPK**, **Google Play**, **Flathub**, and **Microsoft Store** first. If re-applying to IzzyOnDroid later, complete & document full human manual testing on the release APK first.

---

## 4. Flathub (Linux Desktop)
- **Target:** Flatpak wrapping the Linux Tauri/desktop build (`org.polygot.app`).
- **Steps:**
  1. Create a Flatpak manifest (`org.polygot.app.yml`) referencing the tagged GitHub Release AppImage/tarball + SHA-256.
  2. Add AppStream metadata (`org.polygot.app.metainfo.xml`) with screenshots, license (`MIT`), and summary.
  3. Validate locally with `flatpak-builder` and `appstreamcli validate`.
  4. Open a PR against `flathub/flathub` on a new branch `org.polygot.app`.

---

## 5. Microsoft Store (Windows Desktop)
- **Target:** MSIX package (or Win32/NSIS installer submitted via Partner Center).
- **Steps:**
  1. Register/open a Microsoft Partner Center developer account.
  2. Reserve app name **Polygot**.
  3. Upload signed Windows installer/MSIX from GitHub Release (`windows/`), set age rating & privacy policy (`https://polygot-app.pages.dev/privacy.html`).
  4. Submit for certification.

---

## 6. ArtCraft & Community Launchers
- Provide direct SHA-256 checksums alongside every GitHub Release asset:
  - Linux `.AppImage` / `.deb`
  - Windows `.exe` / `.msi`
  - Android `.apk` (and `-fdroid.apk`)
- Include a clean `metainfo.xml` and stable download naming pattern (`Polygot-v<version>-<platform>.<ext>`) so third-party launchers (Gear Lever, Zap, Obtainium, ArtCraft) can track updates automatically.
