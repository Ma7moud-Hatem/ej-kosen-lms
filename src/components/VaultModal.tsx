import { useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Cloud,
  Download,
  ExternalLink,
  HardDriveDownload,
  Loader2,
  Trash2,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import { pickText, t } from '../core/i18n';
import { formatBytes } from '../core/compression';
import type { Catalog, Course, Language, StudentProgress } from '../core/types';

interface VaultModalProps {
  open: boolean;
  lang: Language;
  catalog: Catalog;
  courses: Course[];
  cachedMeta: Record<string, { sizeBytes: number; courseId: string }>;
  storageSaverMode: boolean;
  bulkProgress: { current: number; total: number } | null;
  progress: StudentProgress;
  onToggleStorageSaver: () => void;
  onDownloadAll: () => void;
  onClearCourse: (courseId: string) => void;
  onClearAll: () => void;
  onExportProgress: () => void;
  onImportProgress: (data: StudentProgress) => void;
  onClose: () => void;
}

export function VaultModal({
  open,
  lang,
  catalog,
  courses,
  cachedMeta,
  storageSaverMode,
  bulkProgress,
  progress,
  onToggleStorageSaver,
  onDownloadAll,
  onClearCourse,
  onClearAll,
  onExportProgress,
  onImportProgress,
  onClose,
}: VaultModalProps) {
  const fileRef = useRef<HTMLInputElement>(null);

  const entries = Object.entries(cachedMeta);
  const totalBytes = entries.reduce((s, [, v]) => s + v.sizeBytes, 0);

  const byCourse = courses
    .map((c) => {
      const courseEntries = entries.filter(([, v]) => v.courseId === c.id);
      const bytes = courseEntries.reduce((s, [, v]) => s + v.sizeBytes, 0);
      return { course: c, count: courseEntries.length, bytes };
    })
    .filter((row) => row.count > 0)
    .sort((a, b) => b.bytes - a.bytes);

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as StudentProgress;
      if (parsed && Array.isArray(parsed.studiedIds)) {
        onImportProgress(parsed);
      }
    } catch {
      // ignore invalid file
    } finally {
      e.target.value = '';
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
        >
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[88vh] flex flex-col rounded-3xl bg-[var(--bg-elevated)] border border-[var(--border-strong)] overflow-hidden"
            style={{ boxShadow: 'var(--shadow-float)' }}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 px-6 py-5 border-b border-[var(--border)]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[var(--crimson-soft)] text-[var(--crimson)] flex items-center justify-center">
                  <HardDriveDownload className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-extrabold text-[var(--ink)]">
                    {t(lang, 'vaultTitle')}
                  </h2>
                  <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                    {t(lang, 'vaultSubtitle')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="h-9 w-9 rounded-xl inline-flex items-center justify-center hover:bg-[var(--bg-subtle)] text-[var(--ink-secondary)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto p-6 space-y-5">
              {/* Storage Stats */}
              <div className="grid grid-cols-3 gap-3">
                <StatBox
                  label={t(lang, 'vaultUsed')}
                  value={formatBytes(totalBytes, lang)}
                  accent="var(--ink)"
                />
                <StatBox
                  label={t(lang, 'vaultCachedFiles')}
                  value={String(entries.length)}
                  accent="var(--crimson)"
                />
                <StatBox
                  label={t(lang, 'vaultCompressionImpact')}
                  value={String(byCourse.length)}
                  accent="#1B6B5F"
                />
              </div>

              {/* Smart Storage Saver Toggle */}
              <div className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border)]">
                <div className="flex items-start gap-3">
                  <Zap className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-bold text-[var(--ink)]">
                      {t(lang, 'vaultSaverToggle')}
                    </p>
                    <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                      {t(lang, 'vaultSaverDesc')}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={storageSaverMode}
                  onClick={onToggleStorageSaver}
                  className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${
                    storageSaverMode ? 'bg-[var(--crimson)]' : 'bg-[var(--border-strong)]'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                      storageSaverMode
                        ? 'translate-x-5.5 rtl:-translate-x-5.5'
                        : 'translate-x-0.5 rtl:-translate-x-0.5'
                    }`}
                  />
                </button>
              </div>

              {/* Bulk Actions */}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={Boolean(bulkProgress)}
                  onClick={onDownloadAll}
                  className="flex-1 min-w-[180px] h-10 px-4 rounded-xl inline-flex items-center justify-center gap-2 text-xs font-bold bg-[var(--crimson)] text-white hover:bg-[#940C28] disabled:opacity-70"
                >
                  {bulkProgress ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>
                        {bulkProgress.current}/{bulkProgress.total}
                      </span>
                    </>
                  ) : (
                    <>
                      <Download className="w-4 h-4" />
                      <span>{t(lang, 'vaultDownloadAll')}</span>
                    </>
                  )}
                </button>
                {entries.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearAll}
                    className="h-10 px-4 rounded-xl inline-flex items-center justify-center gap-2 text-xs font-semibold border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-500/15"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>{t(lang, 'vaultClearAll')}</span>
                  </button>
                )}
              </div>

              {/* Per-Course Breakdown */}
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)] mb-2.5">
                  {t(lang, 'vaultCourseBreakdown')}
                </p>
                {byCourse.length === 0 ? (
                  <p className="text-xs text-[var(--ink-secondary)] py-4 text-center rounded-2xl border border-dashed border-[var(--border-strong)]">
                    {t(lang, 'vaultEmpty')}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {byCourse.map(({ course, count, bytes }) => {
                      const pct = totalBytes > 0 ? (bytes / totalBytes) * 100 : 0;
                      return (
                        <div
                          key={course.id}
                          className="p-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border)] space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-[var(--ink)] truncate">
                              <span className="ltr-token font-mono text-[var(--ink-muted)] me-1.5">
                                {course.code}
                              </span>
                              {pickText(lang, course.nameEn, course.nameAr)}
                            </span>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="ltr-token font-mono text-[var(--ink-secondary)]">
                                {count} · {formatBytes(bytes, lang)}
                              </span>
                              <button
                                type="button"
                                onClick={() => onClearCourse(course.id)}
                                className="p-1 rounded hover:bg-rose-500/15 text-[var(--ink-muted)] hover:text-rose-600"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          <div className="h-1.5 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${Math.max(4, pct)}%`, backgroundColor: course.accent }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Google Drive Safe Mirror */}
              <div className="p-4 rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <Cloud className="w-5 h-5 text-[#25466E] dark:text-sky-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-bold text-[var(--ink)]">
                      {t(lang, 'vaultDriveFallback')}
                    </p>
                    <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                      {t(lang, 'vaultDriveFallbackDesc')}
                    </p>
                  </div>
                </div>
                <a
                  href={catalog.meta.driveVaultUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="h-9 px-3.5 rounded-xl inline-flex items-center justify-center gap-1.5 text-xs font-semibold bg-[var(--bg-elevated)] border border-[var(--border-strong)] text-[var(--ink)] shrink-0 hover:border-[var(--crimson)]"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-[var(--crimson)]" />
                  <span>{t(lang, 'openDriveVault')}</span>
                </a>
              </div>

              {/* Study Progress Backup */}
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border)]">
                <span className="text-[11px] font-mono text-[var(--ink-muted)]">
                  {progress.studiedIds.length} studied · {progress.doneTaskIds.length} done
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onExportProgress}
                    className="h-8 px-3 rounded-lg text-xs font-semibold border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {t(lang, 'vaultExportProgress')}
                  </button>
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="h-8 px-3 rounded-lg text-xs font-semibold border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] inline-flex items-center gap-1.5"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {t(lang, 'vaultImportProgress')}
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="application/json"
                    onChange={handleImport}
                    className="hidden"
                  />
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function StatBox({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <div className="p-3 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border)] text-center">
      <p
        className="ltr-token font-mono text-base sm:text-lg font-bold tabular-nums"
        style={{ color: accent }}
      >
        {value}
      </p>
      <p className="text-[10.5px] font-medium text-[var(--ink-muted)] mt-0.5 leading-tight">
        {label}
      </p>
    </div>
  );
}
