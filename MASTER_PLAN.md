# EJ-KOSEN LMS × BEKOSEN — Master Architecture Plan & Roadmap

**Built by:** Mahmoud Hatem · **Team:** BEKOSEN  
**Target Institution:** Egypt-Japan KOSEN (EJ-KOSEN) — 10th of Ramadan City  
**Initial Scope:** Year 1 Materials & Updates Hub (4 Classes `1A–1D` × 13 Subjects, ~100 users)  
**Version:** `v1.0.0` (Designed for rapid iteration: v1.x → v2.0 → v3.0)

---

## 1. Product Philosophy & Design Identity

- **Co-branded visual identity ("Midnight Circuit × Crimson Sun")**:
  - Unites the official **EJ-KOSEN** identity (`#C4102E` crimson sun + crisp editorial black/white) with **Team BEKOSEN (`BK`)** deep midnight navy (`#000B21` / `#030A1C`) and geometric precision drafting grids.
  - **English Default + Spotless Arabic RTL**: Instant switch (`EN` ↔ `عربي`) updates `dir="rtl"`, optical font pairing (`Plus Jakarta Sans` + `Inter` + `IBM Plex Sans Arabic` + `JetBrains Mono`), and mirrored directional icons & Framer Motion springs.
- **Strictly Two Tabs Everywhere (Zero Clutter)**:
  - **Primary Navigation (2 Tabs)**: `Courses` (`المواد`) and `Updates` (`المستجدات`).
  - **Inside Every Course (2 Tabs)**: `Materials` (`المحاضرات`) and `Tasks & Alerts` (`الواجبات والتنبيهات`).
  - Utilities (Search `⌘K`, Language, Theme, Offline Vault, Admin Studio, About) sit cleanly as compact header icons.

---

## 2. System Architecture (Zero-Cost for ~100 Users)

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                     SINGLE SOURCE OF TRUTH (Codebase)                   │
│       React 19 + TypeScript + Vite + Tailwind v4 + Framer Motion        │
└───────────────────┬─────────────────────────────────┬───────────────────┘
                    │                                 │
          ┌─────────▼─────────┐             ┌─────────▼─────────┐
          │   Web / PWA App   │             │   Capacitor APK   │
          │  (GitHub Pages)   │             │  (Lightweight!)   │
          │  All compressed   │◄──fetches───│  NO bundled PDFs  │
          │  PDFs on CDN      │  on demand  │  Caches in IDB    │
          └─────────┬─────────┘             └─────────┬─────────┘
                    │                                 │
                    └────────────┬────────────────────┘
                                 │
             ┌───────────────────▼───────────────────┐
             │         Offline-First Layer           │
             │  • Service Worker (App Shell + SWR)   │
             │  • IndexedDB Blob Store (PDF/HTML)    │
             │  • IndexedDB State (Progress/Drafts)  │
             │  • pdf.js Canvas Viewer (Offline!)    │
             └───────────────────┬───────────────────┘
                                 │
             ┌───────────────────▼───────────────────┐
             │       Pluggable Sync Providers        │
             │  1. Static Manifest (Active v1.0)     │
             │  2. GitHub Contents API (Live $0)     │
             │  3. Google Apps Script (5TB Drive $0) │
             │  4. Supabase Postgres + RLS (v2.0)    │
             └───────────────────┬───────────────────┘
                                 │
             ┌───────────────────▼───────────────────┐
             │     Google Drive Safe Mirror Vault    │
             │  EJ-KOSEN LMS Vault/                  │
             │   ├── 00_Brand_Assets/                │
             │   ├── 01_Year_1_Materials/<Course>/   │
             │   ├── 02_APK_Releases/                │
             │   └── 03_Database_Backups/            │
             └───────────────────────────────────────┘
```

### Why this beats Moodle / heavy native apps for ~100 students:
1. **Tiny Mobile APK (~5–8 MB)** instead of 40–90 MB bloated bundles — downloads PDFs on demand into IndexedDB and lets students delete per-course cache anytime.
2. **Real Ghostscript PDF Compression**: Original 144.13 MB of 68 real Year 1 files shrunk to **84.48 MB (-41.4%)**, with up to **-93.5%** saved on image-heavy lecture slides while preserving crisp vector math formulas!
3. **Zero Hosting Cost ($0/mo)**: GitHub Pages + GitHub Releases + Mahmoud's 5 TB Google Drive Vault.
4. **Never Loses Data**: Every PDF and `catalog.json` snapshot is mirrored inside Google Drive as an instant emergency fallback.

---

## 3. Academic Structure (4 Classes × 13 Subjects)

- **Sections**: `1A`, `1B`, `1C`, `1D` — switching the class pill updates **fixed professor names & emails** and section-targeted announcements/assignments everywhere!
- **Year 1 Subjects (`catalog.json`)**:
  1. `STM111` — Basic Mathematics A1 *(14 real files)*
  2. `STM113` — Basic Mathematics B1 *(A.Prof. Dr. Shady Ghaly — 7 real files)*
  3. `PHY101` — Physics I *(Dr. Mohammed Abdelhameed — 6 real files)*
  4. `STM131` — Chemistry A1 *(Dr. Mona Mohamed — 10 real files)*
  5. `SCI101` — Earth Science *(Dr. Nouran Salama — 6 PDFs + 2 interactive HTML quizzes)*
  6. `ENG142` — Computer Literacy *(7 real files)*
  7. `ENG144` — Python Programming I *(A.Prof. Hany S. E. Mansour — 13 real files)*
  8. `SEC101` — Information Security *(Nasser El-Attar — 3 slides + full book on Drive Vault)*
  9. `ENG101` — English A *(Confirmed course — ready for uploads)*
  10. `ENG102` — English Expression *(Confirmed course — ready for uploads)*
  11. `PED101` — Physical Education *(Confirmed course — ready for uploads)*
  12. `JPN101` — Japanese Language & Culture *(Editable slot — rename anytime in Admin)*
  13. `WRK101` — Workshop & Engineering Lab *(Editable slot — rename anytime in Admin)*

---

## 4. Multi-Version Evolution Roadmap

- **v1.0.0 (Shipped Today)**:
  - Live bilingual Web PWA + Lightweight Android APK
  - Strictly 2-tab UX across app & courses
  - 13×4 fixed professor routing matrix
  - Offline PDF reader (`Paper`/`Sepia`/`Night`, resume page, page bookmarks) + Interactive HTML quiz frame
  - Smart Offline Vault & Compression Studio (Ghostscript CLI + WebP browser compressor)
  - Multi-Admin Studio (RBAC roles, local drafts, GitHub API & Google Apps Script sync bridges)
  - Safe Google Drive Vault backup mirror
- **v1.2.0 (Live Cloud Sync Activation)**:
  - Paste the deployed Google Apps Script URL (`backend/google-apps-script/Code.gs`) or GitHub token into Admin Studio for one-click global publishing.
  - Add push notification reminders via Firebase Cloud Messaging (free tier).
  - Add slide-deck PPTX-to-PDF auto-conversion workflow in GitHub Actions.
- **v2.0.0 (Full Academic Platform)**:
  - Activate `backend/supabase/schema.sql` for real multi-admin email login, audit logs, student profiles, and real-time updates.
  - Student assignment submission uploads & deadline tracker.
  - Attendance integration (connect existing `D1 ATTENDANCE` sheet workflow safely behind auth).
  - Interactive Quiz Engine with auto-grading & mastery analytics.
- **v3.0.0 (Multi-Year & Kosen Ecosystem)**:
  - Scale to Years 1–5 across all 4 specializations (AI & CS, Robotics & Mechatronics, Microelectronics, Green Energy).
  - Project portfolios ("Dream Factory" showcase) & JICA/KIS accreditation archive.
