# Data Safety, Permissions & OAuth Verification — Polygot (Base)

> **Package ID:** `org.polygot.app`  
> **Privacy Policy URL:** `https://polygot-app.pages.dev/privacy.html`

---

## 1. Google Play Data Safety Form Answers

### High-Level Questions
| Question | Answer | Notes |
|---|---|---|
| Does your app collect or share any of the required user data types? | **Yes** *(minimal, optional)* | Only if the user voluntarily signs in with Google or submits a Bug Report. |
| Is all of the user data collected by your app encrypted in transit? | **Yes** | All Google OAuth, Google Drive, GitHub, and Cloudflare Worker requests use HTTPS/TLS 1.2+. |
| Do you provide a way for users to request that their data is deleted? | **Yes** | Users can delete their private `polygot-backup.json` directly from Google Drive AppData, sign out/clear local data in Settings, or revoke access at https://myaccount.google.com/permissions. |
| Committed to Play Families Policy? | **N/A** (Target audience: 13+ / General audience) | Set target age group to 13+ unless explicitly audited for Families. |

### Data Types Declared
| Data Type | Collected? | Shared with 3rd Parties? | Optional? | Purpose |
|---|---|---|---|---|
| **Name & Email Address** | Yes (if signed in with Google) | No | **Yes** (Offline Guest Mode available) | Account management, display profile, role checks in Course Studio |
| **App Activity (Learning Progress / Backup JSON)** | Stored privately in user's own Google Drive `appDataFolder` | No | **Yes** | App functionality (cross-device backup & sync) |
| **Bug Reports / Feedback** *(only if user submits the Report Bug form)* | Yes (title, description, optional contact email, app version) | Creates a public GitHub issue on `mahesh-labs/polygot` (disclosed in UI) | **Yes** | App functionality & diagnostics |
| **Location, Contacts, Photos, Financial, Health, Device IDs, Advertising IDs** | **No** | **No** | — | Not collected |

---

## 2. Android Permissions Justification (`AndroidManifest.xml`)
| Permission | Required For | Play Store Sensitive Review? |
|---|---|---|
| `android.permission.INTERNET` | Optional Google Drive sync, live course catalog updates from GitHub, TTS fallback, bug reporting | No (normal permission) |
| `android.permission.POST_NOTIFICATIONS` *(Android 13+)* | Optional daily study reminder, streak-saver alert, and flashcard review nudges (off unless enabled by user) | No (runtime prompt) |
| `android.permission.RECEIVE_BOOT_COMPLETED` / `SCHEDULE_EXACT_ALARM` *(if used for reminders)* | Restoring user-enabled daily study reminders after device reboot | Document clearly as user-opted study alarm if exact alarm is enabled |

---

## 3. Google Cloud OAuth Consent Screen Verification Notes
- **Scopes requested:**
  - `openid`, `email`, `profile` — Display signed-in name/email and match optional Course Studio creator roles.
  - `https://www.googleapis.com/auth/drive.appdata` *(Non-sensitive app-specific scope!)* — Reads/writes **only** Polygot's hidden `polygot-backup.json` inside the user's private `appDataFolder`; cannot see, list, or modify any other file in Google Drive.
- **Authorized JavaScript Origins (Web OAuth Client):**
  - `https://polygot-app.pages.dev`
  - `https://polygot-premium.pages.dev`
  - `http://localhost:8080` *(local dev)*
- **Android OAuth Client (`org.polygot.app`):**
  - Register **both** your local Upload Key SHA-1 AND **Google Play App Signing SHA-1** (found under *Play Console → Setup → App signing*) once uploaded to Play Console so Google Sign-In works seamlessly on Play Store downloads!
