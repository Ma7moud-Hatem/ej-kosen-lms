import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'framer-motion';
import {
  Cloud,
  Download,
  ExternalLink,
  LogOut,
  RefreshCw,
  ShieldCheck,
  WifiOff,
  GraduationCap,
} from 'lucide-react';
import { t } from './core/i18n';
import { getDueStatus, resolveItemUrl } from './core/compression';
import {
  clearAllCachedFiles,
  clearAdminDraftCatalog,
  clearCourseCachedFiles,
  DEFAULT_PROGRESS,
  DEFAULT_SYNC_CONFIG,
  deleteCachedFile,
  listCachedFileMeta,
  loadAdminDraftCatalog,
  loadCachedCatalog,
  loadStudentProgress,
  loadSyncConfig,
  saveAdminDraftCatalog,
  saveCachedCatalog,
  saveCachedFile,
  saveStudentProgress,
  saveSyncConfig,
} from './core/offlineStore';
import { downloadJsonFile, fetchRemoteCatalog } from './core/sync';
import type {
  AcademicYearNum,
  Catalog,
  Course,
  CourseItem,
  Language,
  SectionId,
  StudentProgress,
  StudentSession,
  SyncConfig,
  TopTab,
} from './core/types';
import { SplashScreen } from './components/SplashScreen';
import { AuthGate } from './components/AuthGate';
import { Header } from './components/Header';
import { CourseCard } from './components/CourseCard';
import { CourseDetailView } from './components/CourseDetailView';
import { UpdatesFeed } from './components/UpdatesFeed';
import { SearchPalette } from './components/SearchPalette';
import { PdfViewer } from './components/PdfViewer';
import { VaultModal } from './components/VaultModal';
import { AdminStudio } from './components/AdminStudio';
import { AboutModal } from './components/AboutModal';

type CourseFilter = 'all' | 'has_files' | 'offline' | 'pinned';

const SECTION_IDS: SectionId[] = ['1A', '1B', '1C', '1D'];
const ACADEMIC_YEARS: AcademicYearNum[] = [1, 2, 3, 4, 5];
const SESSION_KEY = 'ejk_student_session_v1';

export function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [session, setSession] = useState<StudentSession | null>(() => {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? (JSON.parse(raw) as StudentSession) : null;
    } catch {
      return null;
    }
  });
  const [selectedYear, setSelectedYear] = useState<AcademicYearNum>(1);
  const [lang, setLang] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem('ejk_lang');
      return saved === 'ar' ? 'ar' : 'en';
    } catch {
      return 'en';
    }
  });
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('ejk_theme');
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    } catch {
      return false;
    }
  });
  const [section, setSection] = useState<SectionId>(() => {
    try {
      const saved = localStorage.getItem('ejk_section') as SectionId | null;
      return saved && SECTION_IDS.includes(saved) ? saved : '1D';
    } catch {
      return '1D';
    }
  });

  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [hasLocalOverrides, setHasLocalOverrides] = useState(false);
  const [pendingRemoteCatalog, setPendingRemoteCatalog] = useState<Catalog | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<TopTab>('courses');
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [courseFilter, setCourseFilter] = useState<CourseFilter>('all');

  const [progress, setProgress] = useState<StudentProgress>(DEFAULT_PROGRESS);
  const [syncConfig, setSyncConfig] = useState<SyncConfig>(DEFAULT_SYNC_CONFIG);
  const [cachedMeta, setCachedMeta] = useState<
    Record<string, { sizeBytes: number; courseId: string; cachedAt: string }>
  >({});
  const [downloadingIds, setDownloadingIds] = useState<Set<string>>(new Set());
  const [bulkProgress, setBulkProgress] = useState<{ current: number; total: number } | null>(null);

  // Overlays
  const [searchOpen, setSearchOpen] = useState(false);
  const [vaultOpen, setVaultOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [viewerTarget, setViewerTarget] = useState<{ item: CourseItem; course: Course } | null>(
    null
  );

  // Sync HTML lang / dir / theme attributes
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    try {
      localStorage.setItem('ejk_lang', lang);
    } catch {
      // ignore
    }
  }, [lang]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    const meta = document.getElementById('meta-theme-color');
    if (meta) meta.setAttribute('content', isDark ? '#0B0D11' : '#F6F4F0');
    try {
      localStorage.setItem('ejk_theme', isDark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [isDark]);

  useEffect(() => {
    try {
      localStorage.setItem('ejk_section', section);
    } catch {
      // ignore
    }
  }, [section]);

  // Network listeners
  useEffect(() => {
    const up = () => setIsOnline(true);
    const down = () => setIsOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);

  // Command+K / Ctrl+K Search shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const refreshCachedMeta = useCallback(async () => {
    const meta = await listCachedFileMeta();
    setCachedMeta(meta);
  }, []);

  // Boot: load IndexedDB state + bundled/cached catalog + silent remote update check
  useEffect(() => {
    let active = true;
    const boot = async () => {
      try {
        const [savedProg, savedSync, cachedCat, draftCat] = await Promise.all([
          loadStudentProgress(),
          loadSyncConfig(),
          loadCachedCatalog(),
          loadAdminDraftCatalog(),
        ]);
        if (!active) return;
        setProgress(savedProg);
        setSyncConfig(savedSync);

        let localCatalog: Catalog | null = draftCat || cachedCat || null;
        if (draftCat) setHasLocalOverrides(true);

        // Fetch bundled local catalog.json immediately if none cached
        if (!localCatalog) {
          const res = await fetch('./catalog.json');
          if (res.ok) {
            localCatalog = (await res.json()) as Catalog;
            await saveCachedCatalog(localCatalog);
          }
        }

        if (active && localCatalog) {
          setCatalog(localCatalog);
          // Background check for newer live revision
          if (savedSync.autoCheckUpdates && navigator.onLine) {
            const remote = await fetchRemoteCatalog(
              localCatalog.meta.remoteMaterialsBaseUrl,
              savedSync
            );
            if (active && remote) {
              if (!draftCat && remote.meta.dataRevision > localCatalog.meta.dataRevision) {
                setPendingRemoteCatalog(remote);
              } else if (!draftCat && remote.meta.dataRevision === localCatalog.meta.dataRevision) {
                setCatalog(remote);
                await saveCachedCatalog(remote);
              }
            }
          }
        } else if (active) {
          setLoadError('Could not load course catalog.');
        }

        await refreshCachedMeta();
      } catch (e) {
        if (active) setLoadError((e as Error).message);
      }
    };
    void boot();
    return () => {
      active = false;
    };
  }, [refreshCachedMeta]);

  const updateProgress = useCallback((updater: (prev: StudentProgress) => StudentProgress) => {
    setProgress((prev) => {
      const next = updater(prev);
      void saveStudentProgress(next);
      return next;
    });
  }, []);

  const handleToggleStudied = useCallback(
    (itemId: string) => {
      updateProgress((p) => ({
        ...p,
        studiedIds: p.studiedIds.includes(itemId)
          ? p.studiedIds.filter((id) => id !== itemId)
          : [...p.studiedIds, itemId],
      }));
    },
    [updateProgress]
  );

  const handleToggleDone = useCallback(
    (itemId: string) => {
      updateProgress((p) => ({
        ...p,
        doneTaskIds: p.doneTaskIds.includes(itemId)
          ? p.doneTaskIds.filter((id) => id !== itemId)
          : [...p.doneTaskIds, itemId],
      }));
    },
    [updateProgress]
  );

  const handleToggleBookmark = useCallback(
    (itemId: string) => {
      updateProgress((p) => ({
        ...p,
        bookmarkedIds: p.bookmarkedIds.includes(itemId)
          ? p.bookmarkedIds.filter((id) => id !== itemId)
          : [...p.bookmarkedIds, itemId],
      }));
    },
    [updateProgress]
  );

  const handleTogglePinCourse = useCallback(
    (courseId: string) => {
      updateProgress((p) => ({
        ...p,
        pinnedCourseIds: p.pinnedCourseIds.includes(courseId)
          ? p.pinnedCourseIds.filter((id) => id !== courseId)
          : [...p.pinnedCourseIds, courseId],
      }));
    },
    [updateProgress]
  );

  const handleSaveLastPage = useCallback(
    (itemId: string, page: number) => {
      updateProgress((p) => {
        if (p.lastPages[itemId] === page) return p;
        return { ...p, lastPages: { ...p.lastPages, [itemId]: page } };
      });
    },
    [updateProgress]
  );

  const handleTogglePageBookmark = useCallback(
    (itemId: string, page: number) => {
      updateProgress((p) => {
        const cur = p.pageBookmarks[itemId] || [];
        const next = cur.includes(page) ? cur.filter((x) => x !== page) : [...cur, page];
        return { ...p, pageBookmarks: { ...p.pageBookmarks, [itemId]: next } };
      });
    },
    [updateProgress]
  );

  const handleDownloadItem = useCallback(
    async (item: CourseItem) => {
      if (!catalog || !item.url || item.format === 'notice' || item.format === 'link') return;
      setDownloadingIds((prev) => new Set(prev).add(item.id));
      try {
        const resolved = resolveItemUrl(item.url, catalog.meta.remoteMaterialsBaseUrl);
        if (!resolved) return;
        const res = await fetch(resolved);
        if (!res.ok) return;
        const blob = await res.blob();
        await saveCachedFile(item.id, item.courseId, blob);
        await refreshCachedMeta();
      } catch {
        // offline or network error
      } finally {
        setDownloadingIds((prev) => {
          const next = new Set(prev);
          next.delete(item.id);
          return next;
        });
      }
    },
    [catalog, refreshCachedMeta]
  );

  const handleRemoveCachedItem = useCallback(
    async (itemId: string) => {
      await deleteCachedFile(itemId);
      await refreshCachedMeta();
    },
    [refreshCachedMeta]
  );

  const handleDownloadBatch = useCallback(
    async (targets: CourseItem[]) => {
      if (!catalog) return;
      const toFetch = targets.filter(
        (i) => i.url && (i.format === 'pdf' || i.format === 'html') && !cachedMeta[i.id]
      );
      if (toFetch.length === 0) return;
      setBulkProgress({ current: 0, total: toFetch.length });
      for (let idx = 0; idx < toFetch.length; idx += 1) {
        const item = toFetch[idx];
        try {
          const resolved = resolveItemUrl(item.url, catalog.meta.remoteMaterialsBaseUrl);
          if (resolved) {
            const res = await fetch(resolved);
            if (res.ok) {
              const blob = await res.blob();
              await saveCachedFile(item.id, item.courseId, blob);
            }
          }
        } catch {
          // continue downloading remaining files
        }
        setBulkProgress({ current: idx + 1, total: toFetch.length });
      }
      await refreshCachedMeta();
      window.setTimeout(() => setBulkProgress(null), 500);
    },
    [catalog, cachedMeta, refreshCachedMeta]
  );

  const handleClearCourseCache = useCallback(
    async (courseId: string) => {
      await clearCourseCachedFiles(courseId);
      await refreshCachedMeta();
    },
    [refreshCachedMeta]
  );

  const handleClearAllCache = useCallback(async () => {
    await clearAllCachedFiles();
    await refreshCachedMeta();
  }, [refreshCachedMeta]);

  const handleUpdateCatalog = useCallback((next: Catalog) => {
    setCatalog(next);
    setHasLocalOverrides(true);
    void saveAdminDraftCatalog(next);
  }, []);

  const handleResetOverrides = useCallback(async () => {
    await clearAdminDraftCatalog();
    setHasLocalOverrides(false);
    const res = await fetch('./catalog.json');
    if (res.ok) {
      const fresh = (await res.json()) as Catalog;
      setCatalog(fresh);
      await saveCachedCatalog(fresh);
    }
  }, []);

  const handleUpdateSyncConfig = useCallback((next: SyncConfig) => {
    setSyncConfig(next);
    void saveSyncConfig(next);
  }, []);

  const handleApplyRemoteUpdate = useCallback(async () => {
    if (!pendingRemoteCatalog) return;
    setCatalog(pendingRemoteCatalog);
    await saveCachedCatalog(pendingRemoteCatalog);
    setPendingRemoteCatalog(null);
  }, [pendingRemoteCatalog]);

  const courses = useMemo(
    () => (catalog ? [...catalog.courses].sort((a, b) => a.order - b.order) : []),
    [catalog]
  );

  const selectedCourse = useMemo(
    () => courses.find((c) => c.id === selectedCourseId) || null,
    [courses, selectedCourseId]
  );

  // Per-course stats computed for active section
  const courseStats = useMemo(() => {
    const map = new Map<
      string,
      { materials: number; tasks: number; alerts: number; studiedRatio: number; cached: number }
    >();
    if (!catalog) return map;
    for (const c of catalog.courses) {
      const rel = catalog.items.filter(
        (i) => i.courseId === c.id && (i.sections === 'all' || i.sections.includes(section))
      );
      const mats = rel.filter((i) => i.tab === 'materials');
      const tasks = rel.filter((i) => i.tab === 'tasks');
      const alerts = tasks.filter((i) => i.kind === 'alert').length;
      const done =
        mats.filter((m) => progress.studiedIds.includes(m.id)).length +
        tasks.filter((tk) => progress.doneTaskIds.includes(tk.id)).length;
      const cached = rel.filter((i) => Boolean(cachedMeta[i.id])).length;
      map.set(c.id, {
        materials: mats.length,
        tasks: tasks.length,
        alerts,
        studiedRatio: rel.length > 0 ? done / rel.length : 0,
        cached,
      });
    }
    return map;
  }, [catalog, section, progress.studiedIds, progress.doneTaskIds, cachedMeta]);

  const visibleCourses = useMemo(() => {
    return courses
      .filter((c) => {
        const st = courseStats.get(c.id);
        if (courseFilter === 'has_files') return (st?.materials ?? 0) + (st?.tasks ?? 0) > 0;
        if (courseFilter === 'offline') return (st?.cached ?? 0) > 0;
        if (courseFilter === 'pinned') return progress.pinnedCourseIds.includes(c.id);
        return true;
      })
      .sort((a, b) => {
        const ap = Number(progress.pinnedCourseIds.includes(a.id));
        const bp = Number(progress.pinnedCourseIds.includes(b.id));
        if (ap !== bp) return bp - ap;
        return a.order - b.order;
      });
  }, [courses, courseStats, courseFilter, progress.pinnedCourseIds]);

  const updatesBadgeCount = useMemo(() => {
    if (!catalog) return 0;
    return catalog.items.filter((i) => {
      if (i.sections !== 'all' && !i.sections.includes(section)) return false;
      if (i.kind === 'alert') return true;
      const due = getDueStatus(i.dueDate);
      return due.kind !== 'none' && due.days <= 7 && !progress.doneTaskIds.includes(i.id);
    }).length;
  }, [catalog, section, progress.doneTaskIds]);

  const cachedFileKeys = Object.keys(cachedMeta).filter((k) => !k.startsWith('draft:'));
  const totalFiles = catalog?.items.filter((i) => i.format !== 'notice').length ?? 0;
  const totalQuizzes = catalog?.items.filter((i) => i.kind === 'quiz' || i.kind === 'link').length ?? 0;

  const handleAuthenticated = useCallback((nextSession: StudentSession) => {
    setSession(nextSession);
    setSection(nextSession.section);
    setSelectedYear(nextSession.year);
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(nextSession));
    } catch {
      // ignore
    }
  }, []);

  const handleSignOut = useCallback(() => {
    setSession(null);
    setSelectedCourseId(null);
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
  }, []);

  if (!session) {
    return (
      <MotionConfig reducedMotion="user">
        <SplashScreen visible={showSplash} onDone={() => setShowSplash(false)} />
        <AuthGate
          lang={lang}
          isDark={isDark}
          onToggleLang={() => setLang((l) => (l === 'en' ? 'ar' : 'en'))}
          onToggleTheme={() => setIsDark((d) => !d)}
          onAuthenticated={handleAuthenticated}
        />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <SplashScreen visible={showSplash} onDone={() => setShowSplash(false)} />

      <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--ink)]">
        <Header
          lang={lang}
          isDark={isDark}
          isOnline={isOnline}
          studentCode={session.studentCode}
          activeTab={activeTab}
          updatesBadgeCount={updatesBadgeCount}
          cachedFileCount={cachedFileKeys.length}
          hasUpdateBanner={Boolean(pendingRemoteCatalog)}
          onTabChange={(tab) => {
            setActiveTab(tab);
            setSelectedCourseId(null);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onToggleLang={() => setLang((l) => (l === 'en' ? 'ar' : 'en'))}
          onToggleTheme={() => setIsDark((d) => !d)}
          onOpenSearch={() => setSearchOpen(true)}
          onOpenVault={() => setVaultOpen(true)}
          onOpenAdmin={() => setAdminOpen(true)}
          onOpenAbout={() => setAboutOpen(true)}
          onSignOut={handleSignOut}
          onGoHome={() => {
            setActiveTab('courses');
            setSelectedCourseId(null);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />

        {/* Remote Update Banner */}
        <AnimatePresence>
          {pendingRemoteCatalog && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="bg-[var(--crimson)] text-white text-xs px-4 py-2 flex items-center justify-center gap-3"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="font-semibold">
                {t(lang, 'updateAvailable')} (rev #{pendingRemoteCatalog.meta.dataRevision})
              </span>
              <button
                type="button"
                onClick={handleApplyRemoteUpdate}
                className="px-2.5 py-0.5 rounded-full bg-white text-[var(--crimson)] font-bold"
              >
                {t(lang, 'refreshNow')}
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Offline Banner (only shown when actually disconnected) */}
        <AnimatePresence>
          {!isOnline && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="bg-amber-500/15 text-amber-800 dark:text-amber-200 border-b border-amber-500/25 text-xs px-4 py-1.5 flex items-center justify-center gap-2"
            >
              <WifiOff className="w-3.5 h-3.5" />
              <span className="font-medium">
                {t(lang, 'offline')} — {cachedFileKeys.length} {t(lang, 'vaultCachedFiles')}
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Workspace */}
        <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 pt-6 sm:pt-8">
          {loadError && !catalog ? (
            <div className="card-surface rounded-3xl p-10 text-center">
              <p className="font-bold text-[var(--crimson)]">{loadError}</p>
            </div>
          ) : !catalog ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 py-10">
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className="h-44 rounded-2xl bg-[var(--bg-subtle)] animate-pulse border border-[var(--border)]"
                />
              ))}
            </div>
          ) : selectedCourse && activeTab === 'courses' ? (
            <CourseDetailView
              course={selectedCourse}
              section={section}
              lang={lang}
              items={catalog.items}
              progress={progress}
              cachedMeta={cachedMeta}
              downloadingIds={downloadingIds}
              bulkProgress={bulkProgress}
              onBack={() => setSelectedCourseId(null)}
              onOpenItem={(item) => setViewerTarget({ item, course: selectedCourse })}
              onDownloadItem={handleDownloadItem}
              onRemoveCachedItem={handleRemoveCachedItem}
              onDownloadCourseAll={(cid) => {
                const targets = catalog.items.filter(
                  (i) => i.courseId === cid && (i.sections === 'all' || i.sections.includes(section))
                );
                void handleDownloadBatch(targets);
              }}
              onClearCourseCache={handleClearCourseCache}
              onToggleStudied={handleToggleStudied}
              onToggleDone={handleToggleDone}
              onToggleBookmark={handleToggleBookmark}
            />
          ) : activeTab === 'updates' ? (
            <UpdatesFeed
              lang={lang}
              section={section}
              courses={courses}
              items={catalog.items}
              progress={progress}
              onSelectCourse={(cid) => {
                setActiveTab('courses');
                setSelectedCourseId(cid);
              }}
              onOpenItem={(item, course) => setViewerTarget({ item, course })}
              onToggleDone={handleToggleDone}
            />
          ) : (
            <div className="space-y-8 pb-24 md:pb-14">
              {/* Signature EJ-KOSEN Hero */}
              <section className="card-surface relative rounded-[28px] overflow-hidden">
                <div className="absolute inset-0 bg-kumiko pointer-events-none" />
                <div className="absolute -top-24 -end-24 w-72 h-72 rounded-full bg-[#B50F31]/10 blur-3xl pointer-events-none" />
                <div className="absolute top-0 inset-x-0 h-[3px] bg-gradient-to-r from-[#B50F31] via-[#E02447] to-[#25466E]" />

                <div className="relative p-6 sm:p-8 lg:p-10 flex flex-col lg:flex-row lg:items-end justify-between gap-7">
                  <div className="max-w-2xl space-y-4">
                    <div className="inline-flex items-center gap-2.5 px-3 py-1 rounded-full bg-[var(--crimson-soft)] border border-[var(--crimson-ring)]">
                      <img
                        src="./brand/bekosen-badge.png"
                        alt="BEKOSEN"
                        className="w-4 h-4 rounded-full object-contain shrink-0"
                      />
                      <span className="ltr-token font-mono text-[10.5px] font-bold tracking-[0.14em] uppercase text-[var(--crimson)]">
                        {t(lang, 'heroEyebrow')}
                      </span>
                    </div>

                    <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight leading-[1.12] text-[var(--ink)]">
                      {t(lang, 'heroTitle')}
                    </h1>
                    <p className="text-sm sm:text-[15.5px] text-[var(--ink-secondary)] leading-relaxed max-w-xl">
                      {t(lang, 'heroSubtitle')}
                    </p>

                    {/* Academic Year & Class Selectors */}
                    <div className="pt-1 flex flex-wrap items-center gap-x-5 gap-y-3">
                      <div className="flex items-center gap-2.5">
                        <span className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                          {t(lang, 'yearLabel')}
                        </span>
                        <div className="inline-flex items-center p-1 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border)]">
                          {ACADEMIC_YEARS.map((yr) => {
                            const active = selectedYear === yr;
                            return (
                              <button
                                key={yr}
                                type="button"
                                onClick={() => setSelectedYear(yr)}
                                className={`h-8 px-2.5 rounded-xl font-mono text-xs font-bold transition-colors ${
                                  active
                                    ? 'bg-[var(--ink)] text-[var(--bg)] shadow-sm'
                                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                                }`}
                              >
                                <span className="ltr-token">Y{yr}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {selectedYear === 1 && (
                        <div className="flex items-center gap-2.5">
                          <span className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                            {t(lang, 'selectSection')}
                          </span>
                          <div className="inline-flex items-center p-1 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border)]">
                            {catalog.sections.map((sec) => {
                              const active = section === sec.id;
                              return (
                                <button
                                  key={sec.id}
                                  type="button"
                                  onClick={() => setSection(sec.id)}
                                  className={`relative h-8 px-3 sm:px-3.5 rounded-xl font-mono text-xs font-bold transition-colors ${
                                    active
                                      ? 'text-white'
                                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink)]'
                                  }`}
                                >
                                  {active && (
                                    <motion.span
                                      layoutId="ejk-section-pill"
                                      transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                                      className="absolute inset-0 rounded-xl bg-[var(--crimson)] shadow-sm"
                                    />
                                  )}
                                  <span className="relative z-10 ltr-token">{sec.id}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right Compact Metrics + Primary CTAs */}
                  <div className="flex flex-col gap-3 shrink-0 lg:w-[320px]">
                    <div className="grid grid-cols-2 gap-2.5">
                      <HeroStat value={String(courses.length)} label={t(lang, 'statCourses')} />
                      <HeroStat value={String(totalFiles)} label={t(lang, 'statFiles')} />
                      <HeroStat value={String(totalQuizzes)} label={t(lang, 'statSaved')} />
                      <HeroStat
                        value={String(cachedFileKeys.length)}
                        label={t(lang, 'statOffline')}
                        highlight
                        onClick={() => setVaultOpen(true)}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <a
                        href={catalog.meta.apkDownloadUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="h-10 px-3 rounded-xl inline-flex items-center justify-center gap-1.5 text-xs font-bold bg-[var(--ink)] text-[var(--bg)] hover:opacity-90 transition-opacity"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{t(lang, 'downloadApk')}</span>
                      </a>
                      <a
                        href={catalog.meta.driveVaultUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="h-10 px-3 rounded-xl inline-flex items-center justify-center gap-1.5 text-xs font-bold border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--ink)] hover:border-[var(--crimson)] transition-colors"
                      >
                        <Cloud className="w-3.5 h-3.5 text-[var(--crimson)]" />
                        <span>{t(lang, 'openDriveVault')}</span>
                      </a>
                    </div>
                  </div>
                </div>
              </section>

              {selectedYear !== 1 ? (
                <div className="card-surface rounded-3xl py-16 px-6 text-center space-y-3">
                  <div className="w-14 h-14 rounded-2xl mx-auto flex items-center justify-center bg-[var(--bg-subtle)] text-[var(--crimson)]">
                    <GraduationCap className="w-7 h-7" />
                  </div>
                  <h2 className="font-display text-xl font-extrabold text-[var(--ink)]">
                    {t(lang, 'yearLabel')} {selectedYear} — {t(lang, 'yearComingSoonTitle')}
                  </h2>
                  <p className="text-sm text-[var(--ink-secondary)] max-w-md mx-auto leading-relaxed">
                    {t(lang, 'yearComingSoonDesc')}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSelectedYear(1)}
                    className="mt-2 h-10 px-5 rounded-xl bg-[var(--crimson)] text-white text-xs font-bold hover:opacity-90"
                  >
                    {t(lang, 'backToYear1')}
                  </button>
                </div>
              ) : (
                <>
                  {/* Courses Filter Row */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <h2 className="font-display text-lg sm:text-xl font-extrabold text-[var(--ink)]">
                        {t(lang, 'tabCourses')}
                      </h2>
                      <span className="ltr-token font-mono text-xs font-semibold px-2 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[var(--ink-secondary)]">
                        {visibleCourses.length}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                      {(
                        [
                          ['all', t(lang, 'filterAll')],
                          ['has_files', t(lang, 'filterHasFiles')],
                          ['offline', t(lang, 'filterDownloaded')],
                          ['pinned', t(lang, 'filterPinned')],
                        ] as [CourseFilter, string][]
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setCourseFilter(id)}
                          className={`h-8 px-3 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors ${
                            courseFilter === id
                              ? 'bg-[var(--ink)] border-[var(--ink)] text-[var(--bg)]'
                              : 'bg-[var(--bg-elevated)] border-[var(--border)] text-[var(--ink-secondary)] hover:text-[var(--ink)]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 13 Courses Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {visibleCourses.map((course, idx) => {
                      const st = courseStats.get(course.id) ?? {
                        materials: 0,
                        tasks: 0,
                        alerts: 0,
                        studiedRatio: 0,
                        cached: 0,
                      };
                      return (
                        <CourseCard
                          key={course.id}
                          course={course}
                          section={section}
                          lang={lang}
                          index={idx}
                          materialsCount={st.materials}
                          tasksCount={st.tasks}
                          alertsCount={st.alerts}
                          studiedRatio={st.studiedRatio}
                          cachedCount={st.cached}
                          isPinned={progress.pinnedCourseIds.includes(course.id)}
                          onTogglePin={handleTogglePinCourse}
                          onOpen={(cid) => {
                            setSelectedCourseId(cid);
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                        />
                      );
                    })}
                  </div>

                  {visibleCourses.length === 0 && (
                    <div className="card-surface rounded-3xl py-14 text-center">
                      <p className="font-semibold text-[var(--ink)]">{t(lang, 'noSearchMatches')}</p>
                      <button
                        type="button"
                        onClick={() => setCourseFilter('all')}
                        className="mt-3 h-9 px-4 rounded-xl text-xs font-bold bg-[var(--crimson)] text-white"
                      >
                        {t(lang, 'clearFilters')}
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </main>

        {/* Refined Minimal Footer */}
        <footer className="border-t border-[var(--border)] bg-[var(--bg-elevated)]/60 py-6 pb-24 md:pb-6">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[var(--ink-muted)]">
            <div className="flex items-center gap-2.5 flex-wrap justify-center sm:justify-start">
              <img src="./brand/bekosen-badge.png" alt="BEKOSEN" className="h-6 w-6 rounded-full object-contain" />
              <span className="font-semibold text-[var(--ink-secondary)]">
                {lang === 'ar' ? (
                  <>
                    تطوير <strong className="text-[var(--ink)]">محمود حاتم</strong> · فريق{' '}
                    <strong className="text-[var(--crimson)] ltr-token font-mono">BEKOSEN</strong>
                  </>
                ) : (
                  <>
                    Built by <strong className="text-[var(--ink)]">Mahmoud Hatem</strong> ·{' '}
                    <strong className="text-[var(--crimson)] font-mono">BEKOSEN</strong> Team
                  </>
                )}
              </span>
              <span className="hidden sm:inline">·</span>
              <span className="hidden sm:inline">{t(lang, 'brandFull')}</span>
              {catalog && (
                <>
                  <span>·</span>
                  <span className="ltr-token font-mono">v{catalog.meta.appVersion}</span>
                </>
              )}
            </div>
            <div className="flex items-center gap-4 font-semibold">
              <button
                type="button"
                onClick={() => setAboutOpen(true)}
                className="hover:text-[var(--ink)] transition-colors"
              >
                {t(lang, 'aboutInstitute')}
              </button>
              <button
                type="button"
                onClick={() => setVaultOpen(true)}
                className="hover:text-[var(--ink)] transition-colors"
              >
                {t(lang, 'offlineVault')}
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="lg:hidden hover:text-[var(--crimson)] transition-colors inline-flex items-center gap-1"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{t(lang, 'authSignOut')}</span>
              </button>
              <button
                type="button"
                onClick={() => setAdminOpen(true)}
                className="hover:text-[var(--crimson)] transition-colors inline-flex items-center gap-1"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                {t(lang, 'adminStudio')}
              </button>
              {catalog && (
                <a
                  href={catalog.meta.driveVaultUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[var(--crimson)] transition-colors inline-flex items-center gap-1"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Drive</span>
                </a>
              )}
            </div>
          </div>
        </footer>

        {/* Modals & Overlays */}
        {catalog && (
          <>
            <SearchPalette
              open={searchOpen}
              lang={lang}
              section={section}
              courses={courses}
              items={catalog.items}
              onClose={() => setSearchOpen(false)}
              onSelectCourse={(cid) => {
                setActiveTab('courses');
                setSelectedCourseId(cid);
              }}
              onOpenItem={(item, course) => setViewerTarget({ item, course })}
            />

            <PdfViewer
              item={viewerTarget?.item ?? null}
              course={viewerTarget?.course ?? null}
              lang={lang}
              remoteMaterialsBaseUrl={catalog.meta.remoteMaterialsBaseUrl}
              lastPage={viewerTarget ? progress.lastPages[viewerTarget.item.id] : 1}
              bookmarkedPages={
                viewerTarget ? progress.pageBookmarks[viewerTarget.item.id] || [] : []
              }
              onSaveLastPage={handleSaveLastPage}
              onTogglePageBookmark={handleTogglePageBookmark}
              onCached={() => void refreshCachedMeta()}
              onClose={() => setViewerTarget(null)}
            />

            <VaultModal
              open={vaultOpen}
              lang={lang}
              catalog={catalog}
              courses={courses}
              cachedMeta={cachedMeta}
              storageSaverMode={syncConfig.storageSaverMode}
              bulkProgress={bulkProgress}
              progress={progress}
              onToggleStorageSaver={() =>
                handleUpdateSyncConfig({
                  ...syncConfig,
                  storageSaverMode: !syncConfig.storageSaverMode,
                })
              }
              onDownloadAll={() => {
                const targets = catalog.items.filter(
                  (i) => i.sections === 'all' || i.sections.includes(section)
                );
                void handleDownloadBatch(targets);
              }}
              onClearCourse={handleClearCourseCache}
              onClearAll={handleClearAllCache}
              onExportProgress={() => downloadJsonFile(progress, 'ej-kosen-progress.json')}
              onImportProgress={(data) => {
                setProgress(data);
                void saveStudentProgress(data);
              }}
              onClose={() => setVaultOpen(false)}
            />

            <AdminStudio
              open={adminOpen}
              lang={lang}
              catalog={catalog}
              syncConfig={syncConfig}
              hasLocalOverrides={hasLocalOverrides}
              onUpdateCatalog={handleUpdateCatalog}
              onUpdateSyncConfig={handleUpdateSyncConfig}
              onResetOverrides={() => void handleResetOverrides()}
              onClose={() => setAdminOpen(false)}
            />

            <AboutModal
              open={aboutOpen}
              lang={lang}
              isDark={isDark}
              catalog={catalog}
              onClose={() => setAboutOpen(false)}
            />
          </>
        )}
      </div>
    </MotionConfig>
  );
}

function HeroStat({
  value,
  label,
  highlight = false,
  onClick,
}: {
  value: string;
  label: string;
  highlight?: boolean;
  onClick?: () => void;
}) {
  const cls =
    'rounded-2xl p-3 border border-[var(--border)] bg-[var(--bg-elevated)]/90 text-start transition-colors ' +
    (onClick ? 'cursor-pointer hover:border-[var(--crimson-ring)]' : '');
  const content = (
    <>
      <p
        className={`ltr-token font-mono text-xl font-extrabold tabular-nums ${
          highlight ? 'text-emerald-700 dark:text-emerald-400' : 'text-[var(--ink)]'
        }`}
      >
        {value}
      </p>
      <p className="text-[11px] font-medium text-[var(--ink-secondary)] mt-0.5">{label}</p>
    </>
  );
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={cls}>
        {content}
      </button>
    );
  }
  return <div className={cls}>{content}</div>;
}
