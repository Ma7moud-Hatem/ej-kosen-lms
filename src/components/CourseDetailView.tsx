import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  BellRing,
  Bookmark,
  CheckCircle2,
  ClipboardList,
  Download,
  ExternalLink,
  FileText,
  FolderDown,
  Loader2,
  Mail,
  Pin,
  Sparkles,
  Trash2,
  UserRound,
  BookOpenCheck,
  AlertTriangle,
  CalendarClock,
} from 'lucide-react';
import { pickText, t } from '../core/i18n';
import { formatBytes, getDueStatus } from '../core/compression';
import type {
  Course,
  CourseItem,
  CourseTab,
  Language,
  SectionId,
  StudentProgress,
} from '../core/types';
import { CourseIcon, ProgressRing } from './CourseIcon';

interface CourseDetailViewProps {
  course: Course;
  section: SectionId;
  lang: Language;
  items: CourseItem[];
  progress: StudentProgress;
  cachedMeta: Record<string, { sizeBytes: number; courseId: string }>;
  downloadingIds: Set<string>;
  bulkProgress: { current: number; total: number } | null;
  onBack: () => void;
  onOpenItem: (item: CourseItem) => void;
  onDownloadItem: (item: CourseItem) => void;
  onRemoveCachedItem: (itemId: string) => void;
  onDownloadCourseAll: (courseId: string) => void;
  onClearCourseCache: (courseId: string) => void;
  onToggleStudied: (itemId: string) => void;
  onToggleDone: (itemId: string) => void;
  onToggleBookmark: (itemId: string) => void;
}

export function CourseDetailView({
  course,
  section,
  lang,
  items,
  progress,
  cachedMeta,
  downloadingIds,
  bulkProgress,
  onBack,
  onOpenItem,
  onDownloadItem,
  onRemoveCachedItem,
  onDownloadCourseAll,
  onClearCourseCache,
  onToggleStudied,
  onToggleDone,
  onToggleBookmark,
}: CourseDetailViewProps) {
  // Strictly 2 tabs inside every course!
  const [tab, setTab] = useState<CourseTab>('materials');

  const prof = course.instructorsBySection[section];

  const sectionItems = useMemo(
    () =>
      items.filter(
        (i) => i.courseId === course.id && (i.sections === 'all' || i.sections.includes(section))
      ),
    [items, course.id, section]
  );

  const materials = useMemo(
    () =>
      sectionItems
        .filter((i) => i.tab === 'materials')
        .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned))),
    [sectionItems]
  );

  const tasks = useMemo(
    () =>
      sectionItems
        .filter((i) => i.tab === 'tasks')
        .sort((a, b) => {
          const pa = a.kind === 'alert' && a.priority === 'urgent' ? 2 : a.pinned ? 1 : 0;
          const pb = b.kind === 'alert' && b.priority === 'urgent' ? 2 : b.pinned ? 1 : 0;
          if (pa !== pb) return pb - pa;
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        }),
    [sectionItems]
  );

  const downloadable = sectionItems.filter((i) => i.url && (i.format === 'pdf' || i.format === 'html'));
  const cachedInCourse = downloadable.filter((i) => Boolean(cachedMeta[i.id]));
  const totalCachedBytes = sectionItems.reduce(
    (sum, i) => sum + (cachedMeta[i.id]?.sizeBytes ?? 0),
    0
  );

  const completedCount =
    materials.filter((m) => progress.studiedIds.includes(m.id)).length +
    tasks.filter((tk) => progress.doneTaskIds.includes(tk.id)).length;
  const totalCount = materials.length + tasks.length;
  const overallProgress = totalCount > 0 ? completedCount / totalCount : 0;

  const activeList = tab === 'materials' ? materials : tasks;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-6 pb-24 md:pb-12"
    >
      {/* Back button */}
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink)] transition-colors group"
      >
        <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-0.5 rtl:rotate-180 rtl:group-hover:translate-x-0.5" />
        <span>{t(lang, 'backToCourses')}</span>
      </button>

      {/* Course Hero Header */}
      <section className="card-surface relative rounded-3xl overflow-hidden">
        <div
          className="h-2 w-full"
          style={{ backgroundColor: course.accent }}
        />
        <div className="absolute inset-0 bg-seigaiha-dot opacity-60 pointer-events-none" />

        <div className="relative p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4 min-w-0">
            <div
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-md"
              style={{ backgroundColor: course.accent }}
            >
              <CourseIcon icon={course.icon} className="w-7 h-7 sm:w-8 sm:h-8" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="ltr-token font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-[var(--bg-subtle)] text-[var(--ink)]">
                  {course.code}
                </span>
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-[var(--bg-subtle)] text-[var(--ink-secondary)]">
                  {t(lang, 'sectionPrefix')} {section}
                </span>
                {course.isEditableSlot && (
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-amber-500/12 text-amber-700 dark:text-amber-300">
                    {t(lang, 'editableSlotBadge')}
                  </span>
                )}
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--ink)] mt-1.5">
                {pickText(lang, course.nameEn, course.nameAr)}
              </h1>
              <p className="text-sm text-[var(--ink-secondary)] mt-1.5 max-w-2xl leading-relaxed">
                {pickText(lang, course.descriptionEn, course.descriptionAr)}
              </p>

              {/* Fixed Professor Card */}
              <div className="mt-4 inline-flex flex-wrap items-center gap-3 px-3.5 py-2 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border)]">
                <div className="flex items-center gap-2">
                  <UserRound className="w-4 h-4 text-[var(--crimson)]" />
                  <span className="text-xs font-semibold text-[var(--ink)]">
                    {pickText(lang, prof?.nameEn, prof?.nameAr) || 'TBA'}
                  </span>
                </div>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[var(--bg-elevated)] text-[var(--ink-muted)] border border-[var(--border)]">
                  {t(lang, 'fixedTermBadge')}
                </span>
                {prof?.email && (
                  <a
                    href={`mailto:${prof.email}`}
                    className="ltr-token inline-flex items-center gap-1 text-[11px] font-mono text-[var(--ink-secondary)] hover:text-[var(--crimson)]"
                  >
                    <Mail className="w-3 h-3" />
                    <span>{prof.email}</span>
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Right Summary & Offline Controls */}
          <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3 shrink-0">
            <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border)]">
              <ProgressRing progress={overallProgress} size={46} strokeWidth={4} color={course.accent}>
                <span className="font-mono text-xs font-bold tabular-nums">
                  {Math.round(overallProgress * 100)}%
                </span>
              </ProgressRing>
              <div>
                <p className="text-xs font-semibold text-[var(--ink)]">
                  {t(lang, 'studiedProgress')}
                </p>
                <p className="text-[11px] font-mono text-[var(--ink-muted)] tabular-nums">
                  {completedCount} / {totalCount}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {downloadable.length > 0 && (
                <button
                  type="button"
                  disabled={Boolean(bulkProgress)}
                  onClick={() => onDownloadCourseAll(course.id)}
                  className="h-10 px-4 rounded-xl inline-flex items-center gap-2 text-xs font-semibold bg-[var(--crimson)] text-white hover:bg-[#940C28] transition-colors shadow-sm disabled:opacity-70"
                >
                  {bulkProgress ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>
                        {t(lang, 'downloadingCourse')} {bulkProgress.current}/{bulkProgress.total}
                      </span>
                    </>
                  ) : (
                    <>
                      <FolderDown className="w-4 h-4" />
                      <span>
                        {t(lang, 'downloadCourse')} ({cachedInCourse.length}/{downloadable.length})
                      </span>
                    </>
                  )}
                </button>
              )}

              {cachedInCourse.length > 0 && (
                <button
                  type="button"
                  onClick={() => onClearCourseCache(course.id)}
                  className="h-10 px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-medium border border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--crimson)] hover:border-[var(--crimson-ring)] transition-colors"
                  title={`${t(lang, 'removeCourseCache')} (${formatBytes(totalCachedBytes, lang)})`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span className="ltr-token font-mono text-[11px]">
                    {formatBytes(totalCachedBytes, lang)}
                  </span>
                </button>
              )}

              {course.driveFolderUrl && (
                <a
                  href={course.driveFolderUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="h-10 px-3.5 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold border border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--ink)] hover:border-[var(--border-strong)] transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-[var(--crimson)]" />
                  <span>{t(lang, 'openCourseDrive')}</span>
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Strictly 2 Tabs inside Course Detail */}
        <div className="relative flex border-t border-[var(--border)] bg-[var(--bg-elevated)]/70 px-4 sm:px-7 gap-2">
          <CourseTabButton
            active={tab === 'materials'}
            onClick={() => setTab('materials')}
            icon={<FileText className="w-4 h-4" />}
            label={t(lang, 'courseTabMaterials')}
            count={materials.length}
            accent={course.accent}
          />
          <CourseTabButton
            active={tab === 'tasks'}
            onClick={() => setTab('tasks')}
            icon={<ClipboardList className="w-4 h-4" />}
            label={t(lang, 'courseTabTasks')}
            count={tasks.length}
            accent={course.accent}
          />
        </div>
      </section>

      {/* Tab Content */}
      <AnimatePresence mode="wait">
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.22 }}
          className="space-y-2.5"
        >
          {activeList.length === 0 ? (
            <div className="card-surface rounded-3xl py-16 px-6 text-center">
              <div
                className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center mb-3"
                style={{ backgroundColor: `${course.accent}18`, color: course.accent }}
              >
                {tab === 'materials' ? (
                  <FileText className="w-6 h-6" />
                ) : (
                  <ClipboardList className="w-6 h-6" />
                )}
              </div>
              <h3 className="text-base font-bold text-[var(--ink)]">
                {t(lang, tab === 'materials' ? 'emptyMaterialsTitle' : 'emptyTasksTitle')}
              </h3>
              <p className="text-xs sm:text-sm text-[var(--ink-secondary)] mt-1.5 max-w-md mx-auto leading-relaxed">
                {t(lang, tab === 'materials' ? 'emptyMaterialsDesc' : 'emptyTasksDesc')}
              </p>
            </div>
          ) : (
            activeList.map((item) => (
              <CourseItemRow
                key={item.id}
                item={item}
                lang={lang}
                accent={course.accent}
                isCached={Boolean(cachedMeta[item.id])}
                isDownloading={downloadingIds.has(item.id)}
                isChecked={
                  tab === 'materials'
                    ? progress.studiedIds.includes(item.id)
                    : progress.doneTaskIds.includes(item.id)
                }
                isBookmarked={progress.bookmarkedIds.includes(item.id)}
                lastPage={progress.lastPages[item.id]}
                onOpen={() => onOpenItem(item)}
                onDownload={() => onDownloadItem(item)}
                onRemoveCache={() => onRemoveCachedItem(item.id)}
                onToggleCheck={() =>
                  tab === 'materials' ? onToggleStudied(item.id) : onToggleDone(item.id)
                }
                onToggleBookmark={() => onToggleBookmark(item.id)}
              />
            ))
          )}
        </motion.div>
      </AnimatePresence>
    </motion.div>
  );
}

function CourseTabButton({
  active,
  onClick,
  icon,
  label,
  count,
  accent,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  count: number;
  accent: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative h-13 px-3 sm:px-5 inline-flex items-center gap-2 text-sm font-bold transition-colors ${
        active ? 'text-[var(--ink)]' : 'text-[var(--ink-secondary)] hover:text-[var(--ink)]'
      }`}
    >
      <span style={active ? { color: accent } : undefined}>{icon}</span>
      <span>{label}</span>
      <span
        className={`ltr-token font-mono text-[11px] font-semibold px-1.5 py-0.5 rounded-full tabular-nums ${
          active
            ? 'text-white'
            : 'bg-[var(--bg-subtle)] text-[var(--ink-muted)]'
        }`}
        style={active ? { backgroundColor: accent } : undefined}
      >
        {count}
      </span>
      {active && (
        <motion.span
          layoutId="ejk-course-tab-underline"
          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
          className="absolute bottom-0 inset-x-0 h-[3px] rounded-t-full"
          style={{ backgroundColor: accent }}
        />
      )}
    </button>
  );
}

function CourseItemRow({
  item,
  lang,
  accent,
  isCached,
  isDownloading,
  isChecked,
  isBookmarked,
  lastPage,
  onOpen,
  onDownload,
  onRemoveCache,
  onToggleCheck,
  onToggleBookmark,
}: {
  item: CourseItem;
  lang: Language;
  accent: string;
  isCached: boolean;
  isDownloading: boolean;
  isChecked: boolean;
  isBookmarked: boolean;
  lastPage?: number;
  onOpen: () => void;
  onDownload: () => void;
  onRemoveCache: () => void;
  onToggleCheck: () => void;
  onToggleBookmark: () => void;
}) {
  const isAlert = item.kind === 'alert';
  const isQuiz = item.kind === 'quiz';
  const isFile = Boolean(item.url) && item.format !== 'notice';
  const due = getDueStatus(item.dueDate);
  const kindKey = `kind_${item.kind}` as Parameters<typeof t>[1];

  return (
    <div
      className={`card-surface rounded-2xl p-4 sm:p-4.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 transition-all ${
        isAlert ? 'border-[var(--crimson-ring)] bg-[var(--crimson-soft)]/35' : ''
      } ${isChecked ? 'opacity-80' : ''}`}
    >
      <div className="flex items-start gap-3.5 min-w-0 flex-1">
        {/* Status Checkbox */}
        <button
          type="button"
          onClick={onToggleCheck}
          className={`mt-0.5 w-6 h-6 rounded-full inline-flex items-center justify-center shrink-0 border transition-all ${
            isChecked
              ? 'bg-emerald-600 border-emerald-600 text-white'
              : 'border-[var(--border-strong)] hover:border-emerald-500 text-transparent'
          }`}
          title={t(lang, item.tab === 'materials' ? 'markStudied' : 'markDone')}
        >
          <CheckCircle2 className="w-4 h-4" />
        </button>

        {/* Type Icon */}
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
          style={{
            backgroundColor: isAlert
              ? 'var(--crimson-soft)'
              : isQuiz
                ? 'rgba(27,107,95,0.14)'
                : `${accent}16`,
            color: isAlert ? 'var(--crimson)' : isQuiz ? '#1B6B5F' : accent,
          }}
        >
          {isAlert ? (
            item.priority === 'urgent' ? (
              <AlertTriangle className="w-5 h-5" />
            ) : (
              <BellRing className="w-5 h-5" />
            )
          ) : isQuiz ? (
            <Sparkles className="w-5 h-5" />
          ) : item.tab === 'tasks' ? (
            <ClipboardList className="w-5 h-5" />
          ) : (
            <FileText className="w-5 h-5" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            {item.pinned && (
              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--crimson-soft)] text-[var(--crimson)]">
                <Pin className="w-2.5 h-2.5 fill-current" />
              </span>
            )}
            <span
              className="text-[10.5px] font-semibold px-2 py-0.5 rounded-md"
              style={{
                backgroundColor: isAlert ? 'var(--crimson-soft)' : 'var(--bg-subtle)',
                color: isAlert ? 'var(--crimson)' : 'var(--ink-secondary)',
              }}
            >
              {t(lang, kindKey)}
            </span>
            {item.week && (
              <span className="text-[10.5px] font-mono font-medium px-2 py-0.5 rounded-md bg-[var(--bg-subtle)] text-[var(--ink-muted)]">
                {t(lang, 'weekLabel')} {item.week}
              </span>
            )}
            {item.sections !== 'all' && (
              <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300">
                {t(lang, 'onlyFor')} {item.sections.join(', ')}
              </span>
            )}
            {due.kind !== 'none' && (
              <span
                className={`inline-flex items-center gap-1 text-[10.5px] font-semibold px-2 py-0.5 rounded-full ${
                  due.kind === 'overdue' || due.kind === 'today'
                    ? 'bg-[var(--crimson-soft)] text-[var(--crimson)]'
                    : due.kind === 'tomorrow' || due.kind === 'soon'
                      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
                }`}
              >
                <CalendarClock className="w-3 h-3" />
                <span>
                  {due.kind === 'overdue'
                    ? t(lang, 'overdue')
                    : due.kind === 'today'
                      ? t(lang, 'today')
                      : due.kind === 'tomorrow'
                        ? t(lang, 'tomorrow')
                        : `${due.days} ${t(lang, 'daysLeft')}`}
                </span>
              </span>
            )}
          </div>

          <h4
            onClick={isFile ? onOpen : undefined}
            className={`font-semibold text-[14.5px] text-[var(--ink)] mt-1 leading-snug ${
              isFile ? 'cursor-pointer hover:text-[var(--crimson)] transition-colors' : ''
            } ${isChecked ? 'line-through decoration-[var(--ink-muted)]/60' : ''}`}
          >
            {pickText(lang, item.titleEn, item.titleAr)}
          </h4>

          {(item.descriptionEn || item.descriptionAr) && (
            <p className="text-xs text-[var(--ink-secondary)] mt-0.5 leading-relaxed">
              {pickText(lang, item.descriptionEn, item.descriptionAr)}
            </p>
          )}

          {/* Clean File Meta & Downloaded Indicator */}
          {isFile && (
            <div className="mt-2 flex items-center gap-2.5 flex-wrap text-[11px] font-mono text-[var(--ink-muted)]">
              {item.pages ? (
                <span>
                  {item.pages} {t(lang, 'pagesLabel')}
                </span>
              ) : null}
              {item.compressedBytes ? (
                <span className="ltr-token font-semibold text-[var(--ink-secondary)]">
                  {formatBytes(item.compressedBytes, lang)}
                </span>
              ) : null}
              {lastPage && lastPage > 1 ? (
                <span className="text-[10.5px] text-[var(--crimson)] font-medium">
                  p.{lastPage}
                </span>
              ) : null}
              {isCached && (
                <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                  <CheckCircle2 className="w-3 h-3" />
                  {t(lang, 'savedOffline')}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
        <button
          type="button"
          onClick={onToggleBookmark}
          className={`h-9 w-9 rounded-xl inline-flex items-center justify-center border transition-colors ${
            isBookmarked
              ? 'border-amber-400/50 bg-amber-500/12 text-amber-600 dark:text-amber-300'
              : 'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
          }`}
          title={t(lang, isBookmarked ? 'bookmarked' : 'bookmark')}
        >
          <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
        </button>

        {isFile && item.format !== 'link' && (
          <>
            {isCached ? (
              <button
                type="button"
                onClick={onRemoveCache}
                className="h-9 w-9 rounded-xl inline-flex items-center justify-center border border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 hover:bg-rose-500/10 hover:text-rose-600 hover:border-rose-400/40 transition-colors"
                title={t(lang, 'removeCourseCache')}
              >
                <CheckCircle2 className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={isDownloading}
                onClick={onDownload}
                className="h-9 w-9 rounded-xl inline-flex items-center justify-center border border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:border-[var(--border-strong)] transition-colors disabled:opacity-60"
                title={t(lang, 'downloadFile')}
              >
                {isDownloading ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[var(--crimson)]" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={onOpen}
              className="h-9 px-3.5 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold text-white transition-transform active:scale-95"
              style={{ backgroundColor: isQuiz ? '#1B6B5F' : accent }}
            >
              {isQuiz ? (
                <Sparkles className="w-3.5 h-3.5" />
              ) : (
                <BookOpenCheck className="w-3.5 h-3.5" />
              )}
              <span>{t(lang, isQuiz ? 'startQuiz' : 'openViewer')}</span>
            </button>
          </>
        )}

        {item.format === 'link' && item.url && (
          <a
            href={item.url}
            target="_blank"
            rel="noreferrer"
            className="h-9 px-3.5 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold bg-[var(--bg-subtle)] text-[var(--ink)] hover:bg-[var(--border-strong)] transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>{t(lang, 'openExternalLink')}</span>
          </a>
        )}
      </div>
    </div>
  );
}
