export type Language = 'en' | 'ar';
export type ThemeMode = 'light' | 'dark' | 'system';

/** Strictly 2 top-level tabs and 2 course-level tabs */
export type TopTab = 'courses' | 'updates';
export type CourseTab = 'materials' | 'tasks';

export type SectionId = '1A' | '1B' | '1C' | '1D';
export type AcademicYearNum = 1 | 2 | 3 | 4 | 5;

export interface StudentSession {
  email: string;
  studentCode: string;
  year: AcademicYearNum;
  section: SectionId;
  signedInAt: string;
}

export interface SectionInfo {
  id: SectionId;
  nameEn: string;
  nameAr: string;
  shortLabel: string;
  roomEn: string;
  roomAr: string;
  accent: string;
}

export interface Instructor {
  id: string;
  nameEn: string;
  nameAr: string;
  titleEn: string;
  titleAr: string;
  email?: string;
  officeEn?: string;
  officeAr?: string;
}

export interface Course {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  category: 'math' | 'science' | 'computing' | 'language' | 'foundation';
  descriptionEn: string;
  descriptionAr: string;
  accent: string;
  icon:
    | 'sigma'
    | 'compass'
    | 'atom'
    | 'flask'
    | 'globe'
    | 'shield'
    | 'monitor'
    | 'code'
    | 'book'
    | 'message'
    | 'activity'
    | 'languages'
    | 'wrench';
  driveFolderUrl?: string;
  /** Fixed doctor per section for the entire term/year */
  instructorsBySection: Record<SectionId, Instructor>;
  semester: 'S1' | 'S2' | 'YEAR';
  order: number;
  hasConfirmedMaterials?: boolean;
  /** Admin-editable placeholder note */
  isEditableSlot?: boolean;
}

export type ItemTab = 'materials' | 'tasks';

export type ItemKind =
  | 'lecture'
  | 'handout'
  | 'compiled'
  | 'guide'
  | 'quiz'
  | 'assignment'
  | 'worksheet'
  | 'tutorial'
  | 'exam'
  | 'packet'
  | 'alert'
  | 'link';

export interface CourseItem {
  id: string;
  courseId: string;
  tab: ItemTab;
  kind: ItemKind;
  titleEn: string;
  titleAr: string;
  descriptionEn?: string;
  descriptionAr?: string;
  week?: number;
  /** 'all' or specific section IDs */
  sections: SectionId[] | 'all';
  format: 'pdf' | 'html' | 'image' | 'pptx' | 'link' | 'notice';
  /** Relative URL (e.g. "materials/stm111/week-1.pdf") or absolute external URL or "idb:<key>" */
  url?: string;
  driveUrl?: string;
  /** If stored as local admin draft in IndexedDB */
  localBlobKey?: string;
  pages?: number;
  originalBytes?: number;
  compressedBytes?: number;
  savedPercent?: number;
  dueDate?: string; // ISO string
  pinned?: boolean;
  priority?: 'normal' | 'important' | 'urgent';
  createdAt: string; // ISO
  updatedAt?: string;
  authorName?: string;
}

export type AdminRole = 'super_admin' | 'section_admin' | 'course_editor';

export interface AdminUser {
  id: string;
  name: string;
  role: AdminRole;
  /** SHA-256 hex digest of PIN (or plain demo pin hash) */
  pinHash: string;
  sections: SectionId[] | 'all';
  courseIds: string[] | 'all';
  email?: string;
}

export interface CatalogMeta {
  schemaVersion: number;
  appVersion: string;
  dataRevision: number;
  updatedAt: string;
  academicYear: string;
  semesterLabelEn: string;
  semesterLabelAr: string;
  /** Live base URL for remote PDF downloads (used by tiny APK) */
  remoteMaterialsBaseUrl: string;
  driveVaultUrl: string;
  apkDownloadUrl: string;
  apkVersion: string;
  apkSizeLabel: string;
  totalOriginalBytes: number;
  totalCompressedBytes: number;
  totalSavedPercent: number;
  releaseNotesEn: string[];
  releaseNotesAr: string[];
}

export interface Catalog {
  meta: CatalogMeta;
  sections: SectionInfo[];
  courses: Course[];
  items: CourseItem[];
  admins: AdminUser[];
}

export interface StudentProgress {
  studiedIds: string[];
  doneTaskIds: string[];
  bookmarkedIds: string[];
  lastPages: Record<string, number>;
  pageBookmarks: Record<string, number[]>;
  pinnedCourseIds: string[];
}

export type SyncProviderType = 'static' | 'github' | 'apps_script' | 'supabase';

export interface SyncConfig {
  provider: SyncProviderType;
  githubOwner?: string;
  githubRepo?: string;
  githubBranch?: string;
  githubToken?: string;
  appsScriptUrl?: string;
  appsScriptSecret?: string;
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  lastSyncedAt?: string;
  autoCheckUpdates: boolean;
  storageSaverMode: boolean;
}
