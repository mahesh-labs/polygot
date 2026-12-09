# Google Play Store Submission Guide — Polygot (`org.polygot.app`)

Everything needed to publish **Base Polygot (Free & Open-Source)** on Google Play Console.

---

## 1. Ready-to-Upload Signed App Bundle (`.aab`)

Build (or rebuild anytime) with:

```bash
bash android/build-apk.sh --playstore
```

Output file:
- `android/build/out/Polygot-v0.2.9-beta-playstore.aab`

What `--playstore` automatically enforces for Google Play compliance:
- Packages a `bundletool`-validated, signed **Android App Bundle (`.aab`)**
- Targets **Android 16 (`targetSdkVersion 36`)**, `minSdkVersion 24`
- Strips `REQUEST_INSTALL_PACKAGES` and `UpdateCheckJobService` (Google Play handles app updates)
- Keeps native Google Play Services Sign-In & optional Google Drive AppData backup
- Hides GitHub APK updater buttons, Ko-fi/Sponsors links, and external web promos

---

## 2. Store Listing Copy & Graphics (Ready to Upload)

- **App Name:** `Polygot`
- **Short Description (78 chars):**
  > Free open-source language app: 13 languages, 156 pairs, writing & flashcards.
- **Full Description:** Copy from `fastlane/metadata/android/en-US/full_description.txt`
- **Category:** `Education`
- **Tags:** `Language learning`, `Flashcards`, `Offline`
- **Contact Email:** `maheshlabs.dev@gmail.com`
- **Website:** `https://polygot-app.pages.dev`
- **Privacy Policy URL:** `https://polygot-app.pages.dev/privacy.html`

**Graphics (all ready in `store-assets/playstore/`):**
- **App Icon (512×512):** `store-assets/playstore/app-icon-512x512.png`
- **Feature Graphic (1024×500):** `store-assets/playstore/feature-graphic-1024x500.png`
- **Phone Screenshots:** `store-assets/playstore/phone/*.png`
- **Tablet Screenshots (7" & 10"):** `store-assets/playstore/tablet-desktop/*.png`

---

## 3. App Content & Policy Declarations (Play Console)

| Form | Recommended Answers for Base Polygot |
| :--- | :--- |
| **Privacy Policy** | `https://polygot-app.pages.dev/privacy.html` |
| **App Access** | *All functionality is available without special access* (100% guest/offline usable; Google Sign-In is optional) |
| **Ads** | **No**, my app does not contain ads |
| **Content Rating (IARC)** | Reference / Educational app · No violence, no user-generated public chat, no purchases → **Everyone / PEGI 3** |
| **Target Audience** | Select **13–15, 16–17, 18 and over** *(avoids Families/COPPA review overhead)* |
| **News App** | No |
| **Government Apps** | No |
| **Financial Features** | No financial features |
| **Health Features** | No health features |
| **Data Safety** | See exact breakdown below |

### Data Safety Form Breakdown
- **Does your app collect or share any of the required user data types?** → **Yes** *(strictly optional Google Drive AppData backup + optional bug report)*
- **Is all user data encrypted in transit?** → **Yes** (HTTPS/TLS)
- **Do you provide a way for users to request that their data is deleted?** → **Yes** (local data cleared via Clear Data / Uninstall; Google Drive backup deleted directly inside Settings → Disconnect / Delete Cloud Backup, and no user progress is stored on Polygot servers)
- **Data types:**
  - *Personal info → Name & Email address:* Optional, used only for **App functionality** (Google Sign-In & private Google Drive AppData backup), NOT shared with third parties.
  - *App activity → In-app progress / backup file:* Stored strictly in the user's own private Google Drive `appDataFolder`, NOT collected by Polygot servers.
  - *Optional Bug Reports:* Only if user voluntarily submits a GitHub bug/feedback report.

---

## 4. CRITICAL Post-Upload Step: Google Sign-In SHA-1

Google Play re-signs your `.aab` with **Google Play App Signing** before serving it to users.

1. After uploading your first `.aab` to Play Console, open **Test and release → Setup → App signing**.
2. Copy the **App signing key certificate SHA-1** fingerprint.
3. Open **Google Cloud Console → APIs & Services → Credentials** and add an Android OAuth 2.0 Client ID (or update your existing `org.polygot.app` Android client) with that **Play App Signing SHA-1** (keeping your local Upload Key SHA-1 `C5:3B:B4:0F:3D:FB:67:3B:C9:82:F5:DF:4C:79:0C:C6:CB:FE:3B:4E` as well!).
4. Without this step, Google Drive Sign-In will fail on devices installed from Google Play!

---

## 5. Personal Account 12-Tester / 14-Day Closed Test Steps

1. In Play Console, go to **Test and release → Testing → Closed testing → Create track** (e.g., `Beta Testers`).
2. Upload `android/build/out/Polygot-v0.2.7-beta-playstore.aab` and submit the closed test release for review (usually approved in 1–3 days).
3. Under **Testers**, add a Google Group or email list of at least **12 testers** (aim for **15–18** in case a couple opt out!).
4. Share the Play Console **Join on Android / Join on Web** opt-in link — each tester must click **Accept / Join** and install the app from Google Play.
5. Keep at least **12 testers opted in continuously for 14 consecutive days**.
6. Once Day 14 completes, click **Apply for Production** in Play Console, answer the short testing feedback summary, and publish to Production!
