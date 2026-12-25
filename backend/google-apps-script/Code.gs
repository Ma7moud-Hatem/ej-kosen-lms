/**
 * EJ-KOSEN LMS — Zero-Cost Google Drive Live Backend (Google Apps Script)
 *
 * Turns your 5 TB Google Drive into a live multi-admin CMS & file vault
 * for 100+ students at $0/month.
 *
 * SETUP (3 minutes):
 * 1. Open https://script.google.com -> New Project -> paste this file.
 * 2. Replace ROOT_FOLDER_ID with the ID of your "EJ-KOSEN LMS Vault" folder.
 * 3. Set ADMIN_SECRET in Project Settings -> Script Properties (key: ADMIN_SECRET).
 * 4. Click Deploy -> New Deployment -> Web App:
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 5. Copy the Web App URL into EJ-KOSEN LMS -> Admin Studio -> Sync & Backup -> Drive Script.
 */

const ROOT_FOLDER_ID = 'REPLACE_WITH_YOUR_DRIVE_FOLDER_ID';
const CATALOG_FILE_NAME = 'catalog.json';

function getSecret() {
  return PropertiesService.getScriptProperties().getProperty('ADMIN_SECRET') || '';
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function findOrCreateCatalogFile(folder) {
  const files = folder.getFilesByName(CATALOG_FILE_NAME);
  if (files.hasNext()) return files.next();
  return folder.createFile(CATALOG_FILE_NAME, '{}', MimeType.PLAIN_TEXT);
}

function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || 'ping';
  if (action === 'ping') {
    return jsonOut({ ok: true, service: 'EJ-KOSEN LMS Drive Bridge', ts: new Date().toISOString() });
  }
  if (action === 'getCatalog') {
    try {
      const folder = DriveApp.getFolderById(ROOT_FOLDER_ID);
      const file = findOrCreateCatalogFile(folder);
      const content = file.getBlob().getDataAsString('UTF-8');
      return ContentService.createTextOutput(content).setMimeType(ContentService.MimeType.JSON);
    } catch (err) {
      return jsonOut({ ok: false, error: String(err) });
    }
  }
  return jsonOut({ ok: false, error: 'Unknown action' });
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents || '{}');
    const expected = getSecret();
    if (!expected || body.secret !== expected) {
      return jsonOut({ ok: false, error: 'Unauthorized: invalid admin secret' });
    }

    const folder = DriveApp.getFolderById(ROOT_FOLDER_ID);

    if (body.action === 'saveCatalog') {
      const file = findOrCreateCatalogFile(folder);
      // Save a timestamped backup copy inside Backups subfolder
      const backupFolders = folder.getFoldersByName('03_Database_Backups');
      if (backupFolders.hasNext()) {
        const bf = backupFolders.next();
        bf.createFile(
          'catalog-rev-' + (body.catalog.meta.dataRevision || 'x') + '.json',
          JSON.stringify(body.catalog, null, 2),
          MimeType.PLAIN_TEXT
        );
      }
      file.setContent(JSON.stringify(body.catalog, null, 2));
      return jsonOut({ ok: true, revision: body.catalog.meta.dataRevision });
    }

    if (body.action === 'uploadFile') {
      // Accepts base64 file bytes, saves into course subfolder, returns Drive view link
      const courseCode = String(body.courseCode || 'GENERAL').replace(/[^A-Za-z0-9_-]/g, '');
      const subFolders = folder.getFoldersByName('01_Year_1_Materials');
      const materialsRoot = subFolders.hasNext()
        ? subFolders.next()
        : folder.createFolder('01_Year_1_Materials');
      const courseFolders = materialsRoot.getFoldersByName(courseCode);
      const target = courseFolders.hasNext()
        ? courseFolders.next()
        : materialsRoot.createFolder(courseCode);
      const decoded = Utilities.base64Decode(body.base64);
      const blob = Utilities.newBlob(
        decoded,
        body.mimeType || 'application/pdf',
        body.fileName || 'material.pdf'
      );
      const created = target.createFile(blob);
      return jsonOut({
        ok: true,
        fileId: created.getId(),
        url: created.getUrl(),
        downloadUrl: 'https://drive.google.com/uc?export=download&id=' + created.getId(),
      });
    }

    return jsonOut({ ok: false, error: 'Unsupported action' });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}
