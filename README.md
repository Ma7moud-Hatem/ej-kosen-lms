# EJ-KOSEN LMS × BEKOSEN

> Offline-first Year 1 Materials & Updates Hub for **Egypt-Japan KOSEN (10th of Ramadan City)**.  
> **Built by Mahmoud Hatem** under **Team BEKOSEN (`BK`)**.

![EJ-KOSEN](./public/brand/ej-kosen-logo-sm.png)

## Highlights
- **Strictly 2 Primary Tabs** (`Courses` / `Updates`) and **2 Course Tabs** (`Materials` / `Tasks & Alerts`) — zero clutter.
- **Bilingual EN (default) + Arabic RTL** with optical font pairing (`Plus Jakarta Sans` + `Inter` + `IBM Plex Sans Arabic` + `JetBrains Mono`).
- **4 Classes (`1A–1D`) × 13 Subjects** with fixed professor mapping per section.
- **68 Real Year 1 Files Compressed (`144.1 MB → 84.5 MB`, `-41.4%`)** via Ghostscript — up to `-93.5%` on slide decks!
- **Lightweight Android APK** (no bloated bundled PDFs — caches on demand into IndexedDB for full offline study!).
- **Built-in Offline PDF Viewer** (`pdf.js`) with Paper / Sepia / Night reading modes, zoom, page jump, resume last page, and page bookmarks — plus sandboxed interactive HTML midterm practice quizzes.
- **Multi-Admin Studio** with RBAC profiles, client-side WebP compressor, 13×4 doctor matrix, and pluggable sync (`Static`, `GitHub API`, `Google Apps Script 5TB Drive Bridge`, `Supabase v2.0 schema`).
- **Google Drive Safe Vault Mirror** so materials remain accessible even without the app.

## Project Structure
```text
├── public/
│   ├── brand/            # EJ-KOSEN & BEKOSEN official assets & icons
│   ├── materials/        # Ghostscript-compressed PDFs & interactive HTML quizzes
│   ├── catalog.json      # Single source of truth (courses, sections, items, doctors)
│   ├── manifest.webmanifest
│   └── sw.js             # Offline-first Service Worker
├── src/
│   ├── core/             # i18n, IndexedDB offline store, compression, sync adapters, types
│   └── components/       # Header, Splash, CourseCard, CourseDetail, PdfViewer, AdminStudio, Vault, About
├── scripts/
│   ├── compress_pdfs.py  # Ghostscript batch compressor
│   ├── build_catalog.py  # Generates catalog.json
│   └── build_mobile.sh   # Builds tiny Capacitor APK without bundling PDFs
├── backend/
│   ├── google-apps-script/Code.gs   # Free 5TB Google Drive live backend
│   └── supabase/schema.sql          # v2.0 Postgres + RLS upgrade schema
└── android/              # Capacitor Android native project
```

## Development & Build
```bash
npm install
npm run dev          # Local preview
npm run build        # Production web build (includes materials/)
bash scripts/build_mobile.sh   # Lightweight APK build (excludes materials/ -> fetches on demand)
```

## Credits
Created & engineered by **Mahmoud Hatem** under **Team BEKOSEN** for **Egypt-Japan KOSEN**.
