import { createStore, del, get, keys, set } from 'idb-keyval';
import type { Catalog, StudentProgress, SyncConfig } from './types';

// Separate IndexedDB stores so clearing offline PDFs NEVER wipes progress or admin drafts
const blobStore = createStore('ejk-offline-files', 'blobs');
const metaStore = createStore('ejk-app-state', 'kv');

const PROGRESS_KEY = 'student_progress';
const CATALOG_CACHE_KEY = 'cached_catalog';
const ADMIN_DRAFT_KEY = 'admin_draft_catalog';
const SYNC_CONFIG_KEY = 'sync_config';

export const DEFAULT_PROGRESS: StudentProgress = {
  studiedIds: [],
  doneTaskIds: [],
  bookmarkedIds: [],
  lastPages: {},
  pageBookmarks: {},
  pinnedCourseIds: [],
};

export const DEFAULT_SYNC_CONFIG: SyncConfig = {
  provider: 'static',
  githubOwner: 'Ma7moud-Hatem',
  githubRepo: 'ej-kosen-lms',
  githubBranch: 'main',
  autoCheckUpdates: true,
  storageSaverMode: true,
};

export interface CachedBlobEntry {
  blob: Blob;
  mimeType: string;
  sizeBytes: number;
  cachedAt: string;
  courseId: string;
}

export async function saveCachedFile(
  itemId: string,
  courseId: string,
  blob: Blob
): Promise<CachedBlobEntry> {
  const entry: CachedBlobEntry = {
    blob,
    mimeType: blob.type || 'application/pdf',
    sizeBytes: blob.size,
    cachedAt: new Date().toISOString(),
    courseId,
  };
  await set(itemId, entry, blobStore);
  return entry;
}

export async function getCachedFile(itemId: string): Promise<CachedBlobEntry | undefined> {
  return get<CachedBlobEntry>(itemId, blobStore);
}

export async function deleteCachedFile(itemId: string): Promise<void> {
  await del(itemId, blobStore);
}

export async function listCachedFileMeta(): Promise<
  Record<string, { sizeBytes: number; courseId: string; cachedAt: string }>
> {
  const allKeys = await keys(blobStore);
  const result: Record<string, { sizeBytes: number; courseId: string; cachedAt: string }> = {};
  for (const k of allKeys) {
    if (typeof k !== 'string') continue;
    const entry = await get<CachedBlobEntry>(k, blobStore);
    if (entry) {
      result[k] = {
        sizeBytes: entry.sizeBytes,
        courseId: entry.courseId,
        cachedAt: entry.cachedAt,
      };
    }
  }
  return result;
}

export async function clearCourseCachedFiles(courseId: string): Promise<number> {
  const allKeys = await keys(blobStore);
  let removed = 0;
  for (const k of allKeys) {
    if (typeof k !== 'string') continue;
    const entry = await get<CachedBlobEntry>(k, blobStore);
    if (entry && entry.courseId === courseId) {
      await del(k, blobStore);
      removed += 1;
    }
  }
  return removed;
}

export async function clearAllCachedFiles(): Promise<void> {
  const allKeys = await keys(blobStore);
  for (const k of allKeys) {
    await del(k, blobStore);
  }
  if ('caches' in window) {
    await caches.delete('ejk-media-v1.0.0');
  }
}

export async function loadStudentProgress(): Promise<StudentProgress> {
  const data = await get<StudentProgress>(PROGRESS_KEY, metaStore);
  return data ? { ...DEFAULT_PROGRESS, ...data } : { ...DEFAULT_PROGRESS };
}

export async function saveStudentProgress(progress: StudentProgress): Promise<void> {
  await set(PROGRESS_KEY, progress, metaStore);
}

export async function loadCachedCatalog(): Promise<Catalog | undefined> {
  return get<Catalog>(CATALOG_CACHE_KEY, metaStore);
}

export async function saveCachedCatalog(catalog: Catalog): Promise<void> {
  await set(CATALOG_CACHE_KEY, catalog, metaStore);
}

export async function loadAdminDraftCatalog(): Promise<Catalog | undefined> {
  return get<Catalog>(ADMIN_DRAFT_KEY, metaStore);
}

export async function saveAdminDraftCatalog(catalog: Catalog): Promise<void> {
  await set(ADMIN_DRAFT_KEY, catalog, metaStore);
}

export async function clearAdminDraftCatalog(): Promise<void> {
  await del(ADMIN_DRAFT_KEY, metaStore);
}

export async function loadSyncConfig(): Promise<SyncConfig> {
  const saved = await get<SyncConfig>(SYNC_CONFIG_KEY, metaStore);
  return saved ? { ...DEFAULT_SYNC_CONFIG, ...saved } : { ...DEFAULT_SYNC_CONFIG };
}

export async function saveSyncConfig(config: SyncConfig): Promise<void> {
  await set(SYNC_CONFIG_KEY, config, metaStore);
}

export async function saveAdminBlob(blobKey: string, blob: Blob, courseId: string): Promise<void> {
  await saveCachedFile(`draft:${blobKey}`, courseId, blob);
}

export async function getAdminBlob(blobKey: string): Promise<Blob | undefined> {
  const entry = await getCachedFile(`draft:${blobKey}`);
  return entry?.blob;
}
