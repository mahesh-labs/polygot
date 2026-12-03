# Multi-Store Publishing & Future Release Pipeline — Polygot (Base)

Complete operational checklist for shipping **Base Polygot** (`org.polygot.app`) across every store and platform.

---

## 1. Google Play Store (Android — `.aab`)

### One-Time Store Setup
1. **Create Release Keystore (Upload Key)** — store safely offline & in GitHub Actions Secrets (`ANDROID_KEYSTORE_B64`, `ANDROID_KEY_ALIAS`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_PASSWORD`):
   ```bash
   keytool -genkeypair -v -keystore polygot-upload.jks \
     -alias polygot-upload -keyalg RSA -keysize 2048 -validity 10000
   ```
2. **Build Signed `.aab` (Android App Bundle):**
   - Google Play requires `.aab` (not `.apk`) for all new apps.
   - Generate via Gradle (`./gradlew bundleRelease`) or `bundletool` from the compiled Android project (`android/`), bumping `versionCode` every upload.
3. **Register Play App Signing SHA-1 in Google Cloud Console:**
   - After uploading your first `.aab` to *Internal Testing*, copy the **App signing key certificate SHA-1** from *Play Console → Setup → App signing*.
   - Add a new Android OAuth Client in Google Cloud Console for package `org.polygot.app` with that Play Signing SHA-1 (keep your upload/debug SHA-1 client too!).
4. **Upload Listing & Graphics:**
   - Use `store-assets/docs/PLAY_STORE_LISTING.md` + `store-assets/docs/DATA_SAFETY_AND_PERMISSIONS.md`.
   - Upload `store-assets/playstore/app-icon-512x512.png`, `feature-graphic-1024x500.png`, 5 phone PNGs (`1080×1920`), and 2 tablet PNGs (`1920×1080`).
5. **Closed Testing Track (Personal Play Accounts):**
   - Personal Google Play accounts created after Nov 2023 require **12 opted-in testers for 14 continuous days** on the Closed Testing track before Production access unlocks.
   - Automate future metadata & bundle uploads with **Fastlane Supply** using `store-assets/fastlane/metadata/android/en-US/`.

---

## 2. F-Droid & IzzyOnDroid (Open-Source Android)
Because Base Polygot is 100% open-source with zero proprietary SDKs or trackers, it is an ideal F-Droid / IzzyOnDroid candidate:
- **IzzyOnDroid (Fastest — 1–3 days):**
  - Open an RFP issue at `https://gitlab.com/IzzyOnDroid/repo` referencing `https://github.com/mahesh-labs/polygot/releases`.
  - IzzyOnDroid automatically ingests `fastlane/metadata/android/en-US/` (copy `store-assets/fastlane/` to repo root `fastlane/` when submitting!) and pulls signed APKs from GitHub Releases.
- **Official F-Droid (`fdroiddata`):**
  - Ensure APK builds reproducibly from source using only FOSS tools (Android SDK/NDK, no Play Services binaries — Polygot's RFC 8252 browser OAuth works without GMS!).
  - Submit MR to `https://gitlab.com/fdroid/fdroiddata` with `metadata/org.polygot.app.yml`.

---

## 3. Windows — Winget & Microsoft Store
- **Windows Package Manager (`winget`):**
  - Submit a PR to `https://github.com/microsoft/winget-pkgs` pointing to the GitHub Release Inno Setup installer (`Polygot-vX.Y.Z-windows-setup.exe`) and SHA-256 hash.
  - Use `wingetcreate new <installer-url>` to auto-generate the 3 YAML manifests (`MaheshLabs.Polygot.yaml`, `.installer.yaml`, `.locale.en-US.yaml`).
- **Microsoft Store (Free Developer Account / MSIX or Win32):**
  - Microsoft Store accepts Win32 `.exe` / `.msi` installers directly via Partner Center (or packaged `.msix`), reusing our `1920×1080` desktop screenshots and `512×512` icon.

---

## 4. Linux — Flathub, Snap & Distro Packages
- **Flathub:**
  - AppStream metadata is ready at `store-assets/linux/org.polygot.app.metainfo.xml` (references our `1920×1080` desktop screenshots).
  - Submit PR to `https://github.com/flathub/flathub` with `org.polygot.app.yml` Flatpak manifest + `org.polygot.app.metainfo.xml`.
- **GitHub Releases (Already Automated):**
  - Every `v*` tag automatically builds and attaches `.deb`, `.rpm`, `.AppImage`, `.flatpak`, `.tar.gz`, and `.pkg.tar.zst` (Arch) artifacts!

---

## 5. Web PWA — Cloudflare Pages (`polygot-app.pages.dev`)
- Stage and deploy Base Web + Course Studio:
  ```bash
  ./scripts/publish-web.sh
  ```
- Optional GitHub Actions automation: add `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` (`0b556d7418cf549feeae1ac1584982e8`) secrets and run `cloudflare/wrangler-action@v3` (`pages deploy dist-web --project-name=polygot-app --branch=main`) on push to `main`.

---

## 6. Future iOS / Apple App Store (Optional)
- Wrap the existing web root with Capacitor (`capacitor.config.json` already exists in the repo!) + `npx cap add ios`.
- Register an iOS OAuth Client ID in Google Cloud Console (`com.googleusercontent.apps.<id>:/oauth2redirect`).
- Reuse the same `512×512` icon, listing copy, and `1080×1920` phone screenshots (cropped/resized to 6.7" `1290×2796` for App Store Connect).
