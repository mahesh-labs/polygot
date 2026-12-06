# FOSS Android App Repository Submission Guide (Polygot)

Base Polygot includes a dedicated **100% pure FOSS Android flavor** (`bash android/build-apk.sh --fdroid`):
- Zero proprietary Google Play Services (`com.google.android.gms`) libraries or build-time downloads
- Zero `REQUEST_INSTALL_PACKAGES` permission (no self-updating APK downloads)
- Zero external Google Fonts requests (uses Android's built-in Noto fonts)
- Zero non-free app promotion popups
- Optional Google Drive backup uses standard system-browser OAuth 2.0 + PKCE (`AntiFeatures: NonFreeNet`)
- Root Fastlane metadata & screenshots ready at `fastlane/metadata/android/en-US/`

> **Before submitting:** Cut a GitHub Release (e.g., `v0.2.7-beta`) and attach **both**:
> - `Polygot-v0.2.7-beta.apk` (standard build via `bash android/build-apk.sh`)
> - `Polygot-v0.2.7-beta-fdroid.apk` (signed FOSS build via `bash android/build-apk.sh --fdroid`)

---

## 1. Official F-Droid (`gitlab.com/fdroid/fdroiddata`)

### Steps
1. Create or sign in to a **GitLab** account and fork https://gitlab.com/fdroid/fdroiddata.
2. Clone your fork and create a branch:
   ```bash
   git checkout -b add-org.polygot.app
   ```
3. Add `metadata/org.polygot.app.yml` with the exact recipe below (update `versionName`, `versionCode`, `commit`, and `Donate` to your Ko-fi URL once set).
4. Commit, push, and open a **Merge Request** to `fdroid/fdroiddata` with title `New App: org.polygot.app (Polygot)`.
5. F-Droid GitLab CI will automatically build the APK offline and run `fdroid scanner`.

### Ready-to-Paste `metadata/org.polygot.app.yml`
```yaml
AntiFeatures:
  NonFreeNet:
    en-US: Optional Google Drive backup/sync and community GitHub course catalog use external services; the entire app and all 156 courses work 100% offline without signing in.

Categories:
  - Reading
  - Writing

License: MIT
AuthorName: mahesh-labs
WebSite: https://polygot-app.pages.dev/
SourceCode: https://github.com/mahesh-labs/polygot
IssueTracker: https://github.com/mahesh-labs/polygot/issues
Changelog: https://github.com/mahesh-labs/polygot/releases
Donate: https://github.com/sponsors/mahesh-labs
# (Swap or add Ko-fi URL here later once Ko-fi is set up)

AutoName: Polygot

RepoType: git
Repo: https://github.com/mahesh-labs/polygot.git

Builds:
  - versionName: 0.2.7-beta
    versionCode: 22
    commit: v0.2.7-beta
    output: android/build/out/Polygot-v0.2.7-beta-fdroid-unsigned.apk
    sudo:
      - apt-get update
      - apt-get install -y python3
    build:
      - APP_VERSION=$$VERSION$$ bash android/build-apk.sh --fdroid --unsigned

AutoUpdateMode: Version
UpdateCheckMode: Tags
CurrentVersion: 0.2.7-beta
CurrentVersionCode: 22
```

---

## 2. IzzyOnDroid (Fast Track: 1–3 Days Approval)

IzzyOnDroid indexes signed FOSS APKs directly from GitHub Releases and auto-imports your `fastlane/metadata/android/en-US/` metadata and screenshots!

### Steps
1. Make sure `Polygot-v<VERSION>-fdroid.apk` is attached to your latest GitHub Release.
2. Open a new App Submission issue on Codeberg: https://codeberg.org/IzzyOnDroid/repo/issues/new (select the **"App Submission"** template).
3. Paste the details below:

```markdown
- **App Name:** Polygot
- **Package ID:** `org.polygot.app`
- **Source Code:** https://github.com/mahesh-labs/polygot
- **Releases URL:** https://github.com/mahesh-labs/polygot/releases
- **APK Asset Pattern:** `Polygot-*-fdroid.apk` (100% pure FOSS build — zero GMS, zero trackers, zero REQUEST_INSTALL_PACKAGES)
- **License:** MIT (code), CC-BY-SA-4.0 (courses)
- **Fastlane Metadata:** Included at `fastlane/metadata/android/en-US/` (with icon, feature graphic, phone & tablet screenshots, and changelogs)
- **Anti-Features:** Optional `NonFreeNet` (optional Google Drive AppData backup via standard browser OAuth 2.0 + PKCE; app works 100% offline in guest mode without any account)
- **Reproducible / Build Command:** `bash android/build-apk.sh --fdroid`
```

---

## 3. Obtainium (Instant + Crowdsourced Catalog)

1. **Instant Direct Use:** Anyone can import [`store-assets/obtainium.json`](../obtainium.json) into Obtainium right now to track `Polygot-*-fdroid.apk` from GitHub Releases automatically.
2. **Add to Obtainium's Built-in Search Catalog (`apps.obtainium.imranr.dev`):**
   - Fork https://github.com/ImranR98/apps.obtainium.imranr.dev
   - Open a Pull Request adding Polygot to `src/data/apps.ts` (using the JSON in `store-assets/obtainium.json` with category `Education` / `Language Learning`).
   - Once merged, all Obtainium users can search "Polygot" and install it in one tap!

---

## 4. OpenAPK (`openapk.net`)

OpenAPK lists open-source Android apps directly from GitHub Releases and/or F-Droid.

### Steps
1. Visit https://www.openapk.net/submit/
2. Fill in the form:
   - **App Name:** `Polygot`
   - **Package Name:** `org.polygot.app`
   - **Category:** `Education`
   - **License:** `MIT`
   - **GitHub / Source Repository:** `https://github.com/mahesh-labs/polygot`
   - **Website:** `https://polygot-app.pages.dev/`
   - **APK Note:** Point to the `Polygot-*-fdroid.apk` FOSS release asset (and link your F-Droid / IzzyOnDroid page once live).
   - **Short Description:** `Free open-source language app: 13 languages, 156 pairs, writing & flashcards.`
