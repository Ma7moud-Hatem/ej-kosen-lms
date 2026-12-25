# Admin Guide — EJ-KOSEN LMS × BEKOSEN

## 1. Opening Admin Studio
Tap the **gear/sliders icon** in the top bar (or **Admin Studio** in the footer).

Default demo profiles (change hashes inside `public/catalog.json` before production live use):
| Role | Profile | Demo PIN | Permissions |
|---|---|---|---|
| **Super Admin** | Mahmoud (Super Admin) | `2026` | All 13 subjects, all 4 classes, edit course names, 13×4 doctor matrix, sync settings |
| **Section Admin** | Class 1D Representative | `1111` | Publish content & alerts scoped to Class `1D` |
| **Course Editor** | Math & Science Editor | `2222` | Publish materials/tasks for `STM111`, `STM113`, `PHY101`, `STM131`, `SCI101` |

> Generate a new SHA-256 PIN hash anytime:
> ```bash
> python3 -c "import hashlib; print(hashlib.sha256(b'YOUR_NEW_PIN').hexdigest())"
> ```

---

## 2. How Publishing Works (2 Tabs Rule)
Every item you add lands in **exactly one of the two course tabs**:
- **Materials (`المحاضرات`)**: `lecture`, `handout`, `compiled`, `guide`, `quiz`, `link`
- **Tasks & Alerts (`الواجبات والتنبيهات`)**: `assignment`, `worksheet`, `tutorial`, `exam`, `packet`, `alert`

You can target:
- **All Classes** (`1A–1D`) — shared lecture or institute-wide notice
- **Specific Class(es)** (e.g., `1D` only) — section-specific doctor homework or alert!

### Smart Compression
- **Images (PNG/JPG)** dropped in Admin Studio are automatically compressed to **WebP** right inside the browser, showing exact `before → after (-%)`.
- **PDFs** should be compressed before pushing to the repo with:
  ```bash
  python3 scripts/compress_pdfs.py
  python3 scripts/build_catalog.py
  ```

---

## 3. Setting Fixed Doctors per Class (13 × 4 Matrix)
1. Open **Admin Studio → Doctors 13×4**.
2. Fill the English and Arabic professor names for each class (`1A`, `1B`, `1C`, `1D`).
3. Changes immediately reflect on every course card and course header when students select their class!

---

## 4. Going Live for All 100+ Students (Choose Your Free Backend)

### Option A — GitHub Contents API (Zero Server, ~1 Minute)
1. Create a **fine-grained GitHub Personal Access Token** scoped ONLY to `Ma7moud-Hatem/ej-kosen-lms` with `Contents: Read and Write`.
2. In **Admin Studio → Sync & Backup → GitHub API**, enter owner (`Ma7moud-Hatem`), repo (`ej-kosen-lms`), branch (`main`), and token.
3. Click **Publish Live Now** — GitHub Pages rebuilds automatically in ~45 seconds, and all students on Web + APK receive the update banner!

### Option B — Google Apps Script + 5 TB Drive (Zero Cost, Direct Uploads)
1. Open [script.google.com](https://script.google.com) → New Project.
2. Paste `app/backend/google-apps-script/Code.gs`.
3. Set `ROOT_FOLDER_ID` to your `EJ-KOSEN LMS Vault` Drive folder ID.
4. Set `ADMIN_SECRET` under **Project Settings → Script Properties**.
5. Deploy as **Web App** (`Execute as: Me`, `Who has access: Anyone`).
6. Paste the URL + secret into **Admin Studio → Sync & Backup → Drive Script**.

### Option C — Manual Export (Offline Workflow)
Click **Export `catalog.json`**, replace `app/public/catalog.json`, commit & push — instant deploy via GitHub Actions!

### Option D — Supabase Postgres + Auth (v2.0)
Run `app/backend/supabase/schema.sql` in a free Supabase project for full email/password multi-admin auth, RLS security, and realtime notifications.

---

## 5. Emergency Fallback (Google Drive Vault)
If hosting is ever unreachable or a device has issues, share the **EJ-KOSEN LMS Vault** Drive link directly — every compressed and original file stays organized by subject code (`STM111`, `STM113`, `PHY101`, `STM131`, `SCI101`, `ENG142`, `ENG144`, `SEC101`).
