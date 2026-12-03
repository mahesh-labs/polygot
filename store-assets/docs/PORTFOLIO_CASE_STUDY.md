# Portfolio Case Study — Polygot (Open-Source Language Learning)

> **Hero Image (1500×1000):** `store-assets/portfolio/polygot-portfolio-1500x1000.png`  
> **Live Web App:** https://polygot-app.pages.dev/  
> **Live Course Studio:** https://polygot-app.pages.dev/studio  
> **GitHub Repository:** https://github.com/mahesh-labs/polygot  
> **License:** MIT (Open Source)

---

## Elevator Pitch (For Portfolio Grid Card)
**Polygot** is a free, open-source, offline-first language learning platform supporting **13 languages (156 bidirectional pairs)** with guided native script stroke writing, SM-2 spaced-repetition flashcards, an interactive XP activity calendar, private Google Drive sync, and a browser-based Course Studio — built from a single shared codebase for **Web PWA, Android, Windows, and Linux**.

---

## Key Highlights & Metrics
- **13 Languages → 156 Learning Pairs:** Matrix-based curriculum architecture (`courses/matrix/syllabus.json` + per-language packs) lets any speaker learn any target language without duplicating course logic.
- **Native Script Writing Engine:** Custom HTML5 Canvas drawboard with multi-stage stroke guidance (Arrows → Outline → Repeat → Blank) covering Japanese, Chinese, Korean, Arabic, Devanagari, Malayalam, Tamil, Kannada, Telugu, Cyrillic, and Latin scripts.
- **Zero-Server Privacy Model:** Progress syncs directly to the learner's own Google Drive `appDataFolder` via OAuth 2.0 (RFC 8252 PKCE on Android & desktop loopback bridge on Windows/Linux), with full Offline Guest Mode support.
- **Community Course Studio (`/studio`):** Login-gated visual editor for designing units, custom activity mixes, stroke coordinates, and AI-assisted course JSON with role-based governance (`Learner`, `Professor`, `Tester`, `Admin`).
- **Automated 4-Platform CI/CD:** GitHub Actions compiles and publishes **11 release artifacts** per tag across Android (`.apk`), Windows (`.exe`, `.msi`, portable `.zip`), and Linux (`.deb`, `.rpm`, `.AppImage`, `.flatpak`, Arch `.pkg.tar.zst`, `.tar.gz`), while Cloudflare Pages serves the global Web PWA.

---

## Tech Stack Tags
`Vanilla ES Modules` · `PWA & Service Workers` · `HTML5 Canvas` · `Cloudflare Pages & Workers` · `Google Drive AppData API` · `Android WebView + RFC 8252 OAuth` · `C# / WebView2 (Windows)` · `WebKitGTK (Linux)` · `GitHub Actions CI/CD`

---

## Suggested Portfolio Gallery Order
1. **Hero Cover (`1500×1000`):** `store-assets/portfolio/polygot-portfolio-1500x1000.png`
2. **Desktop Learning Path (`1920×1080`):** `store-assets/playstore/tablet-desktop/01-desktop-learning-path-1920x1080.png`
3. **Web Course Studio (`1920×1080`):** `store-assets/playstore/tablet-desktop/02-desktop-course-studio-1920x1080.png`
4. **Mobile Feature Highlights (`1080×1920`):** Guided Writing (`03-guided-writing`), Flashcards (`04-smart-flashcards`), XP Calendar (`05-xp-activity-calendar`).
