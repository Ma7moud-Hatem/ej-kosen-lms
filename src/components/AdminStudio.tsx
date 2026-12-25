import { useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Check,
  CloudUpload,
  Download,
  Edit3,
  FileUp,
  Lock,
  LogOut,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  X,
  AlertCircle,
  Loader2,
  Database,
} from 'lucide-react';
import { pickText, t } from '../core/i18n';
import { compressUploadedFile, formatBytes, sha256Hex } from '../core/compression';
import { downloadJsonFile, publishCatalogLive } from '../core/sync';
import { saveAdminBlob } from '../core/offlineStore';
import type {
  AdminUser,
  Catalog,
  Course,
  CourseItem,
  ItemKind,
  ItemTab,
  Language,
  SectionId,
  SyncConfig,
  SyncProviderType,
} from '../core/types';

interface AdminStudioProps {
  open: boolean;
  lang: Language;
  catalog: Catalog;
  syncConfig: SyncConfig;
  hasLocalOverrides: boolean;
  onUpdateCatalog: (next: Catalog) => void;
  onUpdateSyncConfig: (next: SyncConfig) => void;
  onResetOverrides: () => void;
  onClose: () => void;
}

type AdminPanel = 'content' | 'professors' | 'sync';

const SECTIONS: SectionId[] = ['1A', '1B', '1C', '1D'];

const KINDS_BY_TAB: Record<ItemTab, ItemKind[]> = {
  materials: ['lecture', 'handout', 'compiled', 'guide', 'quiz', 'link'],
  tasks: ['assignment', 'worksheet', 'tutorial', 'exam', 'packet', 'alert'],
};

export function AdminStudio({
  open,
  lang,
  catalog,
  syncConfig,
  hasLocalOverrides,
  onUpdateCatalog,
  onUpdateSyncConfig,
  onResetOverrides,
  onClose,
}: AdminStudioProps) {
  const [activeAdmin, setActiveAdmin] = useState<AdminUser | null>(null);
  const [selectedAdminId, setSelectedAdminId] = useState<string>(catalog.admins[0]?.id ?? '');
  const [pinInput, setPinInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [panel, setPanel] = useState<AdminPanel>('content');

  // Content CRUD
  const [filterCourseId, setFilterCourseId] = useState<string>(catalog.courses[0]?.id ?? '');
  const [editingItem, setEditingItem] = useState<Partial<CourseItem> | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);
  const [compressPreview, setCompressPreview] = useState<{
    name: string;
    orig: number;
    comp: number;
    pct: number;
  } | null>(null);

  // Course slot editing
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);

  // Professor matrix local state
  const [matrixSaved, setMatrixSaved] = useState(false);

  // Live Sync publishing state
  const [syncDraft, setSyncDraft] = useState<SyncConfig>(syncConfig);
  const [publishState, setPublishState] = useState<{
    busy: boolean;
    message: string;
    ok?: boolean;
  } | null>(null);

  const fileRef = useRef<HTMLInputElement>(null);
  const importRef = useRef<HTMLInputElement>(null);

  const allowedCourses = useMemo(() => {
    if (!activeAdmin) return [];
    if (activeAdmin.courseIds === 'all') return catalog.courses;
    return catalog.courses.filter((c) => activeAdmin.courseIds.includes(c.id));
  }, [activeAdmin, catalog.courses]);

  const allowedSections = useMemo<SectionId[]>(() => {
    if (!activeAdmin) return [];
    return activeAdmin.sections === 'all' ? SECTIONS : activeAdmin.sections;
  }, [activeAdmin]);

  const filteredItems = useMemo(() => {
    if (!filterCourseId) return catalog.items;
    return catalog.items.filter((i) => i.courseId === filterCourseId);
  }, [catalog.items, filterCourseId]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const user = catalog.admins.find((a) => a.id === selectedAdminId);
    if (!user) return;
    const digest = await sha256Hex(pinInput.trim());
    if (digest === user.pinHash) {
      setActiveAdmin(user);
      setAuthError(null);
      setPinInput('');
      setSyncDraft(syncConfig);
      if (user.courseIds !== 'all' && user.courseIds[0]) {
        setFilterCourseId(user.courseIds[0]);
      }
    } else {
      setAuthError(t(lang, 'adminInvalidPin'));
    }
  };

  const handleStartNew = () => {
    const defaultCourse = allowedCourses[0]?.id || catalog.courses[0].id;
    const defaultSections: SectionId[] | 'all' =
      activeAdmin?.sections === 'all' ? 'all' : allowedSections;
    setCompressPreview(null);
    setEditingItem({
      id: `item-${Date.now()}`,
      courseId: filterCourseId || defaultCourse,
      tab: 'materials',
      kind: 'lecture',
      titleEn: '',
      titleAr: '',
      descriptionEn: '',
      descriptionAr: '',
      sections: defaultSections,
      format: 'notice',
      priority: 'normal',
      pinned: false,
      createdAt: new Date().toISOString(),
      authorName: activeAdmin?.name,
    });
  };

  const handleFileAttach = async (file: File) => {
    setIsCompressing(true);
    try {
      const result = await compressUploadedFile(file, 1600, 0.72);
      const blobKey = `${Date.now()}-${result.fileName.replace(/[^a-z0-9.-]/gi, '_')}`;
      const targetCourse = editingItem?.courseId || catalog.courses[0].id;
      await saveAdminBlob(blobKey, result.blob, targetCourse);
      const fmt: CourseItem['format'] = result.mimeType.startsWith('image/')
        ? 'image'
        : result.fileName.endsWith('.html')
          ? 'html'
          : 'pdf';
      setEditingItem((prev) => ({
        ...prev,
        format: fmt,
        localBlobKey: blobKey,
        url: `draft:${blobKey}`,
        originalBytes: result.originalBytes,
        compressedBytes: result.compressedBytes,
        savedPercent: result.savedPercent,
        titleEn: prev?.titleEn || file.name.replace(/\.[^.]+$/, ''),
        titleAr: prev?.titleAr || file.name.replace(/\.[^.]+$/, ''),
      }));
      setCompressPreview({
        name: result.fileName,
        orig: result.originalBytes,
        comp: result.compressedBytes,
        pct: result.savedPercent,
      });
    } finally {
      setIsCompressing(false);
    }
  };

  const handleSaveItem = () => {
    if (!editingItem || !editingItem.titleEn?.trim()) return;
    const item: CourseItem = {
      id: editingItem.id || `item-${Date.now()}`,
      courseId: editingItem.courseId || catalog.courses[0].id,
      tab: (editingItem.tab || 'materials') as ItemTab,
      kind: (editingItem.kind || 'lecture') as ItemKind,
      titleEn: editingItem.titleEn.trim(),
      titleAr: editingItem.titleAr?.trim() || editingItem.titleEn.trim(),
      descriptionEn: editingItem.descriptionEn?.trim() || undefined,
      descriptionAr: editingItem.descriptionAr?.trim() || undefined,
      week: editingItem.week ? Number(editingItem.week) : undefined,
      sections: editingItem.sections || 'all',
      format: editingItem.kind === 'alert' ? 'notice' : editingItem.format || 'pdf',
      url: editingItem.kind === 'alert' ? undefined : editingItem.url,
      localBlobKey: editingItem.localBlobKey,
      driveUrl: editingItem.driveUrl?.trim() || undefined,
      originalBytes: editingItem.originalBytes,
      compressedBytes: editingItem.compressedBytes,
      savedPercent: editingItem.savedPercent,
      dueDate: editingItem.dueDate || undefined,
      pinned: Boolean(editingItem.pinned),
      priority: editingItem.priority || 'normal',
      createdAt: editingItem.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      authorName: activeAdmin?.name || editingItem.authorName,
    };

    const exists = catalog.items.some((x) => x.id === item.id);
    const nextItems = exists
      ? catalog.items.map((x) => (x.id === item.id ? item : x))
      : [item, ...catalog.items];

    onUpdateCatalog({
      ...catalog,
      meta: {
        ...catalog.meta,
        dataRevision: catalog.meta.dataRevision + 1,
        updatedAt: new Date().toISOString(),
      },
      items: nextItems,
    });
    setEditingItem(null);
    setCompressPreview(null);
  };

  const handleDeleteItem = (id: string) => {
    if (!window.confirm(t(lang, 'adminConfirmDelete'))) return;
    onUpdateCatalog({
      ...catalog,
      meta: {
        ...catalog.meta,
        dataRevision: catalog.meta.dataRevision + 1,
        updatedAt: new Date().toISOString(),
      },
      items: catalog.items.filter((i) => i.id !== id),
    });
  };

  const handleUpdateInstructor = (
    courseId: string,
    sectionId: SectionId,
    field: 'nameEn' | 'nameAr' | 'email',
    value: string
  ) => {
    const nextCourses = catalog.courses.map((c) => {
      if (c.id !== courseId) return c;
      const cur = c.instructorsBySection[sectionId];
      return {
        ...c,
        instructorsBySection: {
          ...c.instructorsBySection,
          [sectionId]: {
            ...cur,
            [field]: value,
            ...(field === 'nameEn' && !cur.nameAr ? { nameAr: value } : {}),
          },
        },
      };
    });
    onUpdateCatalog({ ...catalog, courses: nextCourses });
    setMatrixSaved(false);
  };

  const handleSaveCourseEdit = () => {
    if (!editingCourse) return;
    onUpdateCatalog({
      ...catalog,
      courses: catalog.courses.map((c) =>
        c.id === editingCourse.id ? { ...editingCourse, isEditableSlot: false } : c
      ),
    });
    setEditingCourse(null);
  };

  const handlePublish = async () => {
    onUpdateSyncConfig(syncDraft);
    setPublishState({ busy: true, message: t(lang, 'syncing') });
    const res = await publishCatalogLive(catalog, syncDraft);
    setPublishState({ busy: false, message: res.message, ok: res.ok });
  };

  const handleImportCatalog = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as Catalog;
      if (parsed && Array.isArray(parsed.courses) && Array.isArray(parsed.items)) {
        onUpdateCatalog(parsed);
        setPublishState({ busy: false, message: 'Imported catalog.json successfully.', ok: true });
      }
    } catch {
      setPublishState({ busy: false, message: 'Invalid catalog JSON file.', ok: false });
    } finally {
      e.target.value = '';
    }
  };

  const isLiveConnected = syncConfig.provider === 'github' || syncConfig.provider === 'apps_script';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-2 sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl max-h-[92vh] flex flex-col rounded-3xl bg-[var(--bg-elevated)] border border-[var(--border-strong)] overflow-hidden"
            style={{ boxShadow: 'var(--shadow-float)' }}
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-[var(--border)] bg-[var(--bg-subtle)]/50">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[var(--crimson)] text-white flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-lg font-extrabold text-[var(--ink)] truncate">
                    {t(lang, 'adminTitle')}
                  </h2>
                  <p className="text-xs text-[var(--ink-secondary)] truncate">
                    {activeAdmin
                      ? `${activeAdmin.name} · ${
                          activeAdmin.role === 'super_admin'
                            ? t(lang, 'adminRoleSuper')
                            : activeAdmin.role === 'section_admin'
                              ? t(lang, 'adminRoleSection')
                              : t(lang, 'adminRoleEditor')
                        }`
                      : t(lang, 'adminSubtitle')}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {activeAdmin && (
                  <button
                    type="button"
                    onClick={() => setActiveAdmin(null)}
                    className="h-9 px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold border border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--crimson)]"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{t(lang, 'adminSignOut')}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="h-9 w-9 rounded-xl inline-flex items-center justify-center hover:bg-[var(--bg-subtle)] text-[var(--ink-secondary)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Auth Gate */}
            {!activeAdmin ? (
              <form
                onSubmit={handleLogin}
                className="p-6 sm:p-10 max-w-md mx-auto w-full flex flex-col gap-4"
              >
                <div className="w-12 h-12 rounded-2xl mx-auto bg-[var(--crimson-soft)] text-[var(--crimson)] flex items-center justify-center">
                  <Lock className="w-6 h-6" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[var(--ink-secondary)]">
                    {t(lang, 'adminSelectProfile')}
                  </label>
                  <select
                    value={selectedAdminId}
                    onChange={(e) => {
                      setSelectedAdminId(e.target.value);
                      setAuthError(null);
                    }}
                    className="w-full h-11 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] text-sm font-medium text-[var(--ink)] focus:outline-none focus:border-[var(--crimson)]"
                  >
                    {catalog.admins.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.role === 'super_admin' ? 'Super' : a.role === 'section_admin' ? `Class ${a.sections === 'all' ? 'All' : a.sections.join(',')}` : 'Editor'})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[var(--ink-secondary)]">
                    {t(lang, 'adminPinLabel')}
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value)}
                    placeholder="••••"
                    className="w-full h-11 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] text-center font-mono text-lg tracking-[0.4em] text-[var(--ink)] focus:outline-none focus:border-[var(--crimson)]"
                  />
                </div>

                {authError && (
                  <p className="text-xs font-semibold text-[var(--crimson)] text-center">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  className="h-11 rounded-xl bg-[var(--crimson)] text-white text-sm font-bold hover:bg-[#940C28] transition-colors"
                >
                  {t(lang, 'adminSignIn')}
                </button>

                <p className="text-[11px] font-mono text-center text-[var(--ink-muted)] leading-relaxed bg-[var(--bg-subtle)] p-3 rounded-xl border border-[var(--border)]">
                  {t(lang, 'adminDemoHint')}
                </p>
              </form>
            ) : (
              <>
                {/* Mode Banner */}
                <div
                  className={`px-5 py-2.5 text-xs font-medium flex items-center gap-2 border-b border-[var(--border)] ${
                    isLiveConnected
                      ? 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                      : 'bg-amber-500/10 text-amber-800 dark:text-amber-200'
                  }`}
                >
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span className="flex-1">
                    {isLiveConnected
                      ? `${t(lang, 'adminConnectedBanner')} (${syncConfig.provider})`
                      : t(lang, 'adminLocalBanner')}
                  </span>
                </div>

                {/* Inner Sub-Nav */}
                <div className="flex items-center gap-1.5 px-5 py-3 border-b border-[var(--border)] overflow-x-auto">
                  <PanelButton
                    active={panel === 'content'}
                    onClick={() => setPanel('content')}
                    icon={<FileUp className="w-4 h-4" />}
                    label={t(lang, 'adminPanelContent')}
                  />
                  <PanelButton
                    active={panel === 'professors'}
                    onClick={() => setPanel('professors')}
                    icon={<Users className="w-4 h-4" />}
                    label={t(lang, 'adminPanelProfessors')}
                  />
                  <PanelButton
                    active={panel === 'sync'}
                    onClick={() => setPanel('sync')}
                    icon={<Database className="w-4 h-4" />}
                    label={t(lang, 'adminPanelSync')}
                  />
                </div>

                <div className="flex-1 overflow-y-auto p-5 sm:p-6">
                  {/* PANEL 1: CONTENT PUBLISHING */}
                  {panel === 'content' && (
                    <div className="space-y-5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-2 flex-1">
                          <select
                            value={filterCourseId}
                            onChange={(e) => setFilterCourseId(e.target.value)}
                            className="h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] text-sm font-semibold text-[var(--ink)] max-w-xs w-full"
                          >
                            {allowedCourses.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.code} — {pickText(lang, c.nameEn, c.nameAr)}
                              </option>
                            ))}
                          </select>
                          {activeAdmin.role === 'super_admin' && (
                            <button
                              type="button"
                              onClick={() => {
                                const c = catalog.courses.find((x) => x.id === filterCourseId);
                                if (c) setEditingCourse({ ...c });
                              }}
                              className="h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink)] inline-flex items-center gap-1.5 shrink-0"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">{t(lang, 'adminCourseEdit')}</span>
                            </button>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={handleStartNew}
                          className="h-10 px-4 rounded-xl bg-[var(--crimson)] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:bg-[#940C28] shrink-0"
                        >
                          <Plus className="w-4 h-4" />
                          <span>{t(lang, 'adminNewItem')}</span>
                        </button>
                      </div>

                      {/* Edit Course Slot Mini Form */}
                      {editingCourse && (
                        <div className="p-4 rounded-2xl border border-[var(--crimson-ring)] bg-[var(--bg-subtle)] space-y-3">
                          <div className="grid sm:grid-cols-3 gap-3">
                            <input
                              value={editingCourse.code}
                              onChange={(e) =>
                                setEditingCourse({ ...editingCourse, code: e.target.value })
                              }
                              placeholder="Code"
                              className="h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-sm font-mono"
                            />
                            <input
                              value={editingCourse.nameEn}
                              onChange={(e) =>
                                setEditingCourse({ ...editingCourse, nameEn: e.target.value })
                              }
                              placeholder="English Name"
                              className="h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-sm"
                            />
                            <input
                              value={editingCourse.nameAr}
                              onChange={(e) =>
                                setEditingCourse({ ...editingCourse, nameAr: e.target.value })
                              }
                              placeholder="الاسم بالعربي"
                              className="h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-sm"
                              dir="rtl"
                            />
                          </div>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingCourse(null)}
                              className="h-8 px-3 rounded-lg text-xs font-semibold border border-[var(--border)] bg-[var(--bg-elevated)]"
                            >
                              {t(lang, 'adminCancel')}
                            </button>
                            <button
                              type="button"
                              onClick={handleSaveCourseEdit}
                              className="h-8 px-3 rounded-lg text-xs font-bold bg-[var(--crimson)] text-white"
                            >
                              {t(lang, 'save')}
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Add / Edit Item Form */}
                      {editingItem && (
                        <div className="p-5 rounded-2xl border border-[var(--crimson-ring)] bg-[var(--bg-subtle)] space-y-4">
                          <div className="flex items-center justify-between">
                            <h3 className="font-bold text-sm text-[var(--ink)]">
                              {catalog.items.some((x) => x.id === editingItem.id)
                                ? t(lang, 'adminEditItem')
                                : t(lang, 'adminNewItem')}
                            </h3>
                            <button
                              type="button"
                              onClick={() => setEditingItem(null)}
                              className="text-[var(--ink-muted)] hover:text-[var(--ink)]"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="grid sm:grid-cols-3 gap-3">
                            <div>
                              <label className="block text-[11px] font-bold text-[var(--ink-secondary)] mb-1">
                                {t(lang, 'adminFieldCourse')}
                              </label>
                              <select
                                value={editingItem.courseId}
                                onChange={(e) =>
                                  setEditingItem({ ...editingItem, courseId: e.target.value })
                                }
                                className="w-full h-10 px-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-xs font-semibold"
                              >
                                {allowedCourses.map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.code} · {pickText(lang, c.nameEn, c.nameAr)}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-[var(--ink-secondary)] mb-1">
                                {t(lang, 'adminFieldTab')}
                              </label>
                              <select
                                value={editingItem.tab}
                                onChange={(e) => {
                                  const nextTab = e.target.value as ItemTab;
                                  setEditingItem({
                                    ...editingItem,
                                    tab: nextTab,
                                    kind: KINDS_BY_TAB[nextTab][0],
                                  });
                                }}
                                className="w-full h-10 px-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-xs font-semibold"
                              >
                                <option value="materials">{t(lang, 'courseTabMaterials')}</option>
                                <option value="tasks">{t(lang, 'courseTabTasks')}</option>
                              </select>
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-[var(--ink-secondary)] mb-1">
                                {t(lang, 'adminFieldKind')}
                              </label>
                              <select
                                value={editingItem.kind}
                                onChange={(e) =>
                                  setEditingItem({
                                    ...editingItem,
                                    kind: e.target.value as ItemKind,
                                  })
                                }
                                className="w-full h-10 px-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-xs font-semibold"
                              >
                                {KINDS_BY_TAB[(editingItem.tab as ItemTab) || 'materials'].map((k) => (
                                  <option key={k} value={k}>
                                    {t(lang, `kind_${k}` as Parameters<typeof t>[1])}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          <div className="grid sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[11px] font-bold text-[var(--ink-secondary)] mb-1">
                                {t(lang, 'adminFieldTitleEn')} *
                              </label>
                              <input
                                value={editingItem.titleEn || ''}
                                onChange={(e) =>
                                  setEditingItem({ ...editingItem, titleEn: e.target.value })
                                }
                                dir="ltr"
                                className="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-sm"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-[var(--ink-secondary)] mb-1">
                                {t(lang, 'adminFieldTitleAr')}
                              </label>
                              <input
                                value={editingItem.titleAr || ''}
                                onChange={(e) =>
                                  setEditingItem({ ...editingItem, titleAr: e.target.value })
                                }
                                dir="rtl"
                                className="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-sm"
                              />
                            </div>
                          </div>

                          <div className="grid sm:grid-cols-2 gap-3">
                            <input
                              value={editingItem.descriptionEn || ''}
                              onChange={(e) =>
                                setEditingItem({ ...editingItem, descriptionEn: e.target.value })
                              }
                              placeholder={t(lang, 'adminFieldDescEn')}
                              dir="ltr"
                              className="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-xs"
                            />
                            <input
                              value={editingItem.descriptionAr || ''}
                              onChange={(e) =>
                                setEditingItem({ ...editingItem, descriptionAr: e.target.value })
                              }
                              placeholder={t(lang, 'adminFieldDescAr')}
                              dir="rtl"
                              className="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-xs"
                            />
                          </div>

                          {/* Target sections + week + due date */}
                          <div className="grid sm:grid-cols-3 gap-3 items-end">
                            <div>
                              <label className="block text-[11px] font-bold text-[var(--ink-secondary)] mb-1">
                                {t(lang, 'adminFieldSections')}
                              </label>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {activeAdmin.sections === 'all' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEditingItem({ ...editingItem, sections: 'all' })
                                    }
                                    className={`h-8 px-2.5 rounded-lg text-xs font-bold border ${
                                      editingItem.sections === 'all'
                                        ? 'bg-[var(--crimson)] border-[var(--crimson)] text-white'
                                        : 'bg-[var(--bg-elevated)] border-[var(--border)] text-[var(--ink-secondary)]'
                                    }`}
                                  >
                                    {t(lang, 'filterAll')}
                                  </button>
                                )}
                                {allowedSections.map((sid) => {
                                  const sel =
                                    Array.isArray(editingItem.sections) &&
                                    editingItem.sections.includes(sid);
                                  return (
                                    <button
                                      key={sid}
                                      type="button"
                                      onClick={() => {
                                        const cur = Array.isArray(editingItem.sections)
                                          ? editingItem.sections
                                          : [];
                                        const next = cur.includes(sid)
                                          ? cur.filter((x) => x !== sid)
                                          : [...cur, sid];
                                        setEditingItem({
                                          ...editingItem,
                                          sections: next.length ? next : [sid],
                                        });
                                      }}
                                      className={`h-8 px-2.5 rounded-lg font-mono text-xs font-bold border ${
                                        sel
                                          ? 'bg-[var(--crimson)] border-[var(--crimson)] text-white'
                                          : 'bg-[var(--bg-elevated)] border-[var(--border)] text-[var(--ink-secondary)]'
                                      }`}
                                    >
                                      {sid}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <div>
                              <label className="block text-[11px] font-bold text-[var(--ink-secondary)] mb-1">
                                {t(lang, 'adminFieldDue')}
                              </label>
                              <input
                                type="date"
                                value={editingItem.dueDate?.slice(0, 10) || ''}
                                onChange={(e) =>
                                  setEditingItem({ ...editingItem, dueDate: e.target.value })
                                }
                                className="w-full h-9 px-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-xs"
                              />
                            </div>

                            <div className="flex items-center gap-3">
                              <input
                                type="number"
                                min={1}
                                max={20}
                                value={editingItem.week || ''}
                                onChange={(e) =>
                                  setEditingItem({
                                    ...editingItem,
                                    week: e.target.value ? Number(e.target.value) : undefined,
                                  })
                                }
                                placeholder={t(lang, 'weekLabel')}
                                className="w-24 h-9 px-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-xs font-mono"
                              />
                              <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={Boolean(editingItem.pinned)}
                                  onChange={(e) =>
                                    setEditingItem({ ...editingItem, pinned: e.target.checked })
                                  }
                                  className="accent-[#B50F31]"
                                />
                                <span>{t(lang, 'pinItem')}</span>
                              </label>
                            </div>
                          </div>

                          {/* Drag/Drop File + Smart Compressor */}
                          {editingItem.kind !== 'alert' && (
                            <div className="grid sm:grid-cols-2 gap-3">
                              <button
                                type="button"
                                onClick={() => fileRef.current?.click()}
                                className="h-20 px-4 rounded-xl border-2 border-dashed border-[var(--border-strong)] hover:border-[var(--crimson)] bg-[var(--bg-elevated)] flex flex-col items-center justify-center gap-1 text-center transition-colors"
                              >
                                {isCompressing ? (
                                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--crimson)]">
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    {t(lang, 'adminCompressing')}
                                  </span>
                                ) : (
                                  <>
                                    <Upload className="w-4 h-4 text-[var(--crimson)]" />
                                    <span className="text-[11px] font-medium text-[var(--ink-secondary)]">
                                      {compressPreview
                                        ? `${compressPreview.name} · ${formatBytes(
                                            compressPreview.orig,
                                            lang
                                          )} → ${formatBytes(compressPreview.comp, lang)}${
                                            compressPreview.pct > 0
                                              ? ` (-${compressPreview.pct}%)`
                                              : ''
                                          }`
                                        : t(lang, 'adminDropHint')}
                                    </span>
                                  </>
                                )}
                              </button>
                              <input
                                ref={fileRef}
                                type="file"
                                accept=".pdf,.png,.jpg,.jpeg,.webp,.html"
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) void handleFileAttach(f);
                                  e.target.value = '';
                                }}
                              />

                              <div className="space-y-1.5">
                                <label className="block text-[11px] font-bold text-[var(--ink-secondary)]">
                                  {t(lang, 'adminFieldDriveUrl')}
                                </label>
                                <input
                                  value={editingItem.driveUrl || ''}
                                  onChange={(e) =>
                                    setEditingItem({ ...editingItem, driveUrl: e.target.value })
                                  }
                                  dir="ltr"
                                  placeholder="https://drive.google.com/..."
                                  className="w-full h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-xs font-mono"
                                />
                              </div>
                            </div>
                          )}

                          <div className="flex justify-end gap-2 pt-2">
                            <button
                              type="button"
                              onClick={() => setEditingItem(null)}
                              className="h-9 px-4 rounded-xl text-xs font-semibold border border-[var(--border)] bg-[var(--bg-elevated)]"
                            >
                              {t(lang, 'adminCancel')}
                            </button>
                            <button
                              type="button"
                              onClick={handleSaveItem}
                              className="h-9 px-5 rounded-xl text-xs font-bold bg-[var(--crimson)] text-white hover:bg-[#940C28]"
                            >
                              {t(lang, 'adminSaveItem')}
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Existing Items List */}
                      <div className="space-y-2">
                        {filteredItems.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[var(--border)] bg-[var(--bg)]/60"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--ink-secondary)]">
                                  {item.tab === 'materials'
                                    ? t(lang, 'courseTabMaterials')
                                    : t(lang, 'courseTabTasks')}
                                </span>
                                <span className="text-[10px] font-mono text-[var(--ink-muted)]">
                                  {item.sections === 'all'
                                    ? t(lang, 'allSections')
                                    : item.sections.join(', ')}
                                </span>
                                {item.compressedBytes && (
                                  <span className="ltr-token text-[10px] font-mono text-emerald-700 dark:text-emerald-400">
                                    {formatBytes(item.compressedBytes, lang)}
                                  </span>
                                )}
                              </div>
                              <p className="text-sm font-semibold text-[var(--ink)] truncate mt-0.5">
                                {pickText(lang, item.titleEn, item.titleAr)}
                              </p>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => setEditingItem({ ...item })}
                                className="h-8 w-8 rounded-lg inline-flex items-center justify-center hover:bg-[var(--bg-subtle)] text-[var(--ink-secondary)]"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteItem(item.id)}
                                className="h-8 w-8 rounded-lg inline-flex items-center justify-center hover:bg-rose-500/12 text-[var(--ink-muted)] hover:text-rose-600"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* PANEL 2: 13×4 PROFESSOR MATRIX */}
                  {panel === 'professors' && (
                    <div className="space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <h3 className="font-bold text-base text-[var(--ink)]">
                            {t(lang, 'adminMatrixTitle')}
                          </h3>
                          <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                            {t(lang, 'adminMatrixDesc')}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setMatrixSaved(true)}
                          className="h-9 px-4 rounded-xl bg-[var(--crimson)] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                        >
                          <Check className="w-4 h-4" />
                          <span>
                            {matrixSaved ? t(lang, 'adminMatrixSaved') : t(lang, 'adminSaveMatrix')}
                          </span>
                        </button>
                      </div>

                      <div className="overflow-x-auto rounded-2xl border border-[var(--border)]">
                        <table className="w-full text-xs border-collapse min-w-[780px]">
                          <thead>
                            <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border)]">
                              <th className="text-start p-3 font-bold text-[var(--ink)] w-48">
                                {t(lang, 'adminFieldCourse')}
                              </th>
                              {SECTIONS.map((s) => (
                                <th
                                  key={s}
                                  className="text-start p-3 font-mono font-bold text-[var(--crimson)]"
                                >
                                  {t(lang, 'sectionPrefix')} {s}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--border)]">
                            {allowedCourses.map((course) => (
                              <tr key={course.id} className="hover:bg-[var(--bg-subtle)]/35">
                                <td className="p-3 align-top">
                                  <span className="ltr-token font-mono text-[10px] font-bold text-[var(--ink-muted)]">
                                    {course.code}
                                  </span>
                                  <p className="font-semibold text-[var(--ink)]">
                                    {pickText(lang, course.nameEn, course.nameAr)}
                                  </p>
                                </td>
                                {SECTIONS.map((sid) => {
                                  const canEdit =
                                    activeAdmin.role === 'super_admin' ||
                                    allowedSections.includes(sid);
                                  const prof = course.instructorsBySection[sid];
                                  return (
                                    <td key={sid} className="p-2.5 align-top space-y-1.5">
                                      <input
                                        disabled={!canEdit}
                                        value={prof?.nameEn || ''}
                                        onChange={(e) =>
                                          handleUpdateInstructor(
                                            course.id,
                                            sid,
                                            'nameEn',
                                            e.target.value
                                          )
                                        }
                                        placeholder="Dr. Name"
                                        dir="ltr"
                                        className="w-full h-8 px-2 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] text-[11px] disabled:opacity-50"
                                      />
                                      <input
                                        disabled={!canEdit}
                                        value={prof?.nameAr || ''}
                                        onChange={(e) =>
                                          handleUpdateInstructor(
                                            course.id,
                                            sid,
                                            'nameAr',
                                            e.target.value
                                          )
                                        }
                                        placeholder="الاسم بالعربي"
                                        dir="rtl"
                                        className="w-full h-8 px-2 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] text-[11px] disabled:opacity-50"
                                      />
                                    </td>
                                  );
                                })}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* PANEL 3: SYNC & BACKUP */}
                  {panel === 'sync' && (
                    <div className="space-y-5 max-w-2xl">
                      <div className="grid sm:grid-cols-2 gap-3">
                        <div className="p-4 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border)]">
                          <p className="text-[11px] font-bold text-[var(--ink-muted)] uppercase">
                            {t(lang, 'adminStatsTitle')}
                          </p>
                          <p className="font-mono text-2xl font-bold text-[var(--ink)] mt-1">
                            {catalog.courses.length} × {catalog.sections.length}
                          </p>
                          <p className="text-xs text-[var(--ink-secondary)]">
                            {catalog.items.length} items · rev #{catalog.meta.dataRevision}
                          </p>
                        </div>
                        <div className="p-4 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border)]">
                          <p className="text-[11px] font-bold text-[var(--ink-muted)] uppercase">
                            Compression Impact
                          </p>
                          <p className="font-mono text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1">
                            -{catalog.meta.totalSavedPercent}%
                          </p>
                          <p className="text-xs text-[var(--ink-secondary)] ltr-token font-mono">
                            {formatBytes(catalog.meta.totalOriginalBytes, lang)} →{' '}
                            {formatBytes(catalog.meta.totalCompressedBytes, lang)}
                          </p>
                        </div>
                      </div>

                      {/* Provider Selector */}
                      <div className="p-5 rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)]/50 space-y-4">
                        <label className="block text-xs font-bold text-[var(--ink)]">
                          Live Multi-Admin Sync Backend (Zero-Cost Options)
                        </label>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {(
                            [
                              ['static', 'Local Draft'],
                              ['github', 'GitHub API'],
                              ['apps_script', 'Drive Script'],
                              ['supabase', 'Supabase v2'],
                            ] as [SyncProviderType, string][]
                          ).map(([id, label]) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => setSyncDraft({ ...syncDraft, provider: id })}
                              className={`h-10 rounded-xl text-xs font-bold border transition-colors ${
                                syncDraft.provider === id
                                  ? 'bg-[var(--crimson)] border-[var(--crimson)] text-white'
                                  : 'bg-[var(--bg-elevated)] border-[var(--border)] text-[var(--ink-secondary)]'
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>

                        {syncDraft.provider === 'github' && (
                          <div className="grid sm:grid-cols-2 gap-3">
                            <input
                              value={syncDraft.githubOwner || ''}
                              onChange={(e) =>
                                setSyncDraft({ ...syncDraft, githubOwner: e.target.value })
                              }
                              placeholder="Owner (e.g. Ma7moud-Hatem)"
                              dir="ltr"
                              className="h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-xs font-mono"
                            />
                            <input
                              value={syncDraft.githubRepo || ''}
                              onChange={(e) =>
                                setSyncDraft({ ...syncDraft, githubRepo: e.target.value })
                              }
                              placeholder="Repo (e.g. ej-kosen-lms)"
                              dir="ltr"
                              className="h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-xs font-mono"
                            />
                            <input
                              value={syncDraft.githubBranch || 'main'}
                              onChange={(e) =>
                                setSyncDraft({ ...syncDraft, githubBranch: e.target.value })
                              }
                              placeholder="Branch (main)"
                              dir="ltr"
                              className="h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-xs font-mono"
                            />
                            <input
                              type="password"
                              value={syncDraft.githubToken || ''}
                              onChange={(e) =>
                                setSyncDraft({ ...syncDraft, githubToken: e.target.value })
                              }
                              placeholder="Fine-grained PAT (Contents: RW)"
                              dir="ltr"
                              className="h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-xs font-mono"
                            />
                          </div>
                        )}

                        {syncDraft.provider === 'apps_script' && (
                          <div className="grid sm:grid-cols-2 gap-3">
                            <input
                              value={syncDraft.appsScriptUrl || ''}
                              onChange={(e) =>
                                setSyncDraft({ ...syncDraft, appsScriptUrl: e.target.value })
                              }
                              placeholder="https://script.google.com/macros/s/.../exec"
                              dir="ltr"
                              className="h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-xs font-mono"
                            />
                            <input
                              type="password"
                              value={syncDraft.appsScriptSecret || ''}
                              onChange={(e) =>
                                setSyncDraft({ ...syncDraft, appsScriptSecret: e.target.value })
                              }
                              placeholder="Shared Admin Secret"
                              dir="ltr"
                              className="h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-xs font-mono"
                            />
                          </div>
                        )}

                        {syncDraft.provider === 'supabase' && (
                          <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
                            Ready-to-run Postgres + RLS schema is saved at{' '}
                            <code className="ltr-token font-mono px-1.5 py-0.5 rounded bg-[var(--bg-elevated)]">
                              backend/supabase/schema.sql
                            </code>{' '}
                            for v2.0 authentication &amp; realtime updates.
                          </p>
                        )}

                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateSyncConfig(syncDraft);
                              setPublishState({
                                busy: false,
                                message: 'Sync settings saved on this device.',
                                ok: true,
                              });
                            }}
                            className="h-9 px-4 rounded-xl text-xs font-semibold border border-[var(--border-strong)] bg-[var(--bg-elevated)]"
                          >
                            {t(lang, 'save')}
                          </button>
                          {(syncDraft.provider === 'github' ||
                            syncDraft.provider === 'apps_script') && (
                            <button
                              type="button"
                              disabled={publishState?.busy}
                              onClick={handlePublish}
                              className="h-9 px-4 rounded-xl text-xs font-bold bg-[var(--crimson)] text-white inline-flex items-center gap-1.5 disabled:opacity-60"
                            >
                              <CloudUpload className="w-4 h-4" />
                              <span>{t(lang, 'adminSyncPublish')}</span>
                            </button>
                          )}
                        </div>

                        {publishState && (
                          <p
                            className={`text-xs font-medium ${
                              publishState.ok
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : publishState.ok === false
                                  ? 'text-[var(--crimson)]'
                                  : 'text-[var(--ink-secondary)]'
                            }`}
                          >
                            {publishState.message}
                          </p>
                        )}
                      </div>

                      {/* Export / Import / Reset */}
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => downloadJsonFile(catalog, 'catalog.json')}
                          className="h-9 px-4 rounded-xl text-xs font-semibold border border-[var(--border-strong)] bg-[var(--bg-elevated)] inline-flex items-center gap-1.5"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>{t(lang, 'adminSyncExport')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => importRef.current?.click()}
                          className="h-9 px-4 rounded-xl text-xs font-semibold border border-[var(--border-strong)] bg-[var(--bg-elevated)] inline-flex items-center gap-1.5"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>{t(lang, 'adminSyncImport')}</span>
                        </button>
                        <input
                          ref={importRef}
                          type="file"
                          accept="application/json"
                          onChange={handleImportCatalog}
                          className="hidden"
                        />
                        {hasLocalOverrides && (
                          <button
                            type="button"
                            onClick={onResetOverrides}
                            className="h-9 px-4 rounded-xl text-xs font-semibold border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400 inline-flex items-center gap-1.5"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>{t(lang, 'adminSyncReset')}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function PanelButton({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-9 px-3.5 rounded-xl inline-flex items-center gap-2 text-xs font-bold whitespace-nowrap transition-colors ${
        active
          ? 'bg-[var(--crimson)] text-white'
          : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink)]'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
