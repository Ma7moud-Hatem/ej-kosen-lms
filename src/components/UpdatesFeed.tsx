import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  BellRing,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  FileText,
  Sparkles,
} from 'lucide-react';
import { pickText, t } from '../core/i18n';
import { formatBytes, getDueStatus } from '../core/compression';
import type { Course, CourseItem, Language, SectionId, StudentProgress } from '../core/types';
import { CourseIcon } from './CourseIcon';

type FeedFilter = 'all' | 'due' | 'alerts' | 'assignments' | 'slides' | 'pending';

interface UpdatesFeedProps {
  lang: Language;
  section: SectionId;
  courses: Course[];
  items: CourseItem[];
  progress: StudentProgress;
  onSelectCourse: (courseId: string) => void;
  onOpenItem: (item: CourseItem, course: Course) => void;
  onToggleDone: (itemId: string) => void;
}

export function UpdatesFeed({
  lang,
  section,
  courses,
  items,
  progress,
  onSelectCourse,
  onOpenItem,
  onToggleDone,
}: UpdatesFeedProps) {
  const [filter, setFilter] = useState<FeedFilter>('all');

  const courseMap = useMemo(() => new Map(courses.map((c) => [c.id, c])), [courses]);

  const feedItems = useMemo(() => {
    const visible = items
      .filter((i) => i.sections === 'all' || i.sections.includes(section))
      .sort((a, b) => {
        const pa = a.kind === 'alert' && a.priority === 'urgent' ? 3 : a.pinned ? 2 : a.kind === 'alert' ? 1 : 0;
        const pb = b.kind === 'alert' && b.priority === 'urgent' ? 3 : b.pinned ? 2 : b.kind === 'alert' ? 1 : 0;
        if (pa !== pb) return pb - pa;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });

    return visible.filter((item) => {
      if (filter === 'alerts') return item.kind === 'alert';
      if (filter === 'assignments') {
        return ['assignment', 'worksheet', 'tutorial', 'exam', 'packet'].includes(item.kind);
      }
      if (filter === 'slides') return item.tab === 'materials';
      if (filter === 'due') {
        const d = getDueStatus(item.dueDate);
        return d.kind !== 'none' && !progress.doneTaskIds.includes(item.id);
      }
      if (filter === 'pending') {
        return item.tab === 'tasks' && item.kind !== 'alert' && !progress.doneTaskIds.includes(item.id);
      }
      return true;
    });
  }, [items, section, filter, progress.doneTaskIds]);

  const filters: { id: FeedFilter; label: string }[] = [
    { id: 'all', label: t(lang, 'filterAll') },
    { id: 'alerts', label: t(lang, 'filterAlerts') },
    { id: 'due', label: t(lang, 'filterDueSoon') },
    { id: 'assignments', label: t(lang, 'filterAssignments') },
    { id: 'pending', label: t(lang, 'filterPending') },
    { id: 'slides', label: t(lang, 'filterSlides') },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28 }}
      className="space-y-6 pb-24 md:pb-12"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold uppercase tracking-[0.16em] text-[var(--crimson)]">
            <Sparkles className="w-3.5 h-3.5" />
            {t(lang, 'sectionPrefix')} {section}
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--ink)] mt-1">
            {t(lang, 'updatesTitle')}
          </h1>
          <p className="text-sm text-[var(--ink-secondary)] mt-1">
            {t(lang, 'updatesSubtitle')} {t(lang, 'sectionPrefix')} {section}
          </p>
        </div>
      </div>

      {/* Filter pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        {filters.map((f) => {
          const active = filter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`h-9 px-3.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-all ${
                active
                  ? 'bg-[var(--crimson)] border-[var(--crimson)] text-white shadow-sm'
                  : 'bg-[var(--bg-elevated)] border-[var(--border)] text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:border-[var(--border-strong)]'
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {/* Feed list */}
      {feedItems.length === 0 ? (
        <div className="card-surface rounded-3xl py-16 px-6 text-center">
          <div className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center bg-[var(--bg-subtle)] text-[var(--ink-muted)] mb-3">
            <BellRing className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-[var(--ink)]">{t(lang, 'noUpdatesTitle')}</h3>
          <p className="text-xs sm:text-sm text-[var(--ink-secondary)] mt-1">
            {t(lang, 'noUpdatesDesc')}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {feedItems.slice(0, 60).map((item, idx) => {
            const c = courseMap.get(item.courseId);
            if (!c) return null;
            const isAlert = item.kind === 'alert';
            const isTask = item.tab === 'tasks' && !isAlert;
            const done = progress.doneTaskIds.includes(item.id);
            const due = getDueStatus(item.dueDate);
            const kindKey = `kind_${item.kind}` as Parameters<typeof t>[1];

            return (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, delay: Math.min(idx * 0.02, 0.2) }}
                className={`card-surface rounded-2xl p-4 flex items-start gap-3.5 ${
                  isAlert ? 'border-[var(--crimson-ring)] bg-[var(--crimson-soft)]/30' : ''
                } ${done ? 'opacity-70' : ''}`}
              >
                {isTask ? (
                  <button
                    type="button"
                    onClick={() => onToggleDone(item.id)}
                    className={`mt-0.5 w-6 h-6 rounded-full inline-flex items-center justify-center shrink-0 border transition-colors ${
                      done
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'border-[var(--border-strong)] hover:border-emerald-500 text-transparent'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                  </button>
                ) : (
                  <div
                    className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 text-white"
                    style={{ backgroundColor: isAlert ? 'var(--crimson)' : c.accent }}
                  >
                    {isAlert ? (
                      <AlertTriangle className="w-4 h-4" />
                    ) : (
                      <CourseIcon icon={c.icon} className="w-4 h-4" />
                    )}
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => onSelectCourse(c.id)}
                      className="ltr-token font-mono text-[10.5px] font-bold px-2 py-0.5 rounded-md text-white hover:opacity-90"
                      style={{ backgroundColor: c.accent }}
                    >
                      {c.code}
                    </button>
                    <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-md bg-[var(--bg-subtle)] text-[var(--ink-secondary)]">
                      {t(lang, kindKey)}
                    </span>
                    {isAlert && item.priority === 'urgent' && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--crimson)] text-white">
                        {t(lang, 'priorityUrgent')}
                      </span>
                    )}
                    {due.kind !== 'none' && (
                      <span
                        className={`inline-flex items-center gap-1 text-[10.5px] font-semibold px-2 py-0.5 rounded-full ${
                          due.kind === 'overdue' || due.kind === 'today'
                            ? 'bg-[var(--crimson-soft)] text-[var(--crimson)]'
                            : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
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

                  <h3
                    onClick={() => (item.url ? onOpenItem(item, c) : onSelectCourse(c.id))}
                    className={`font-semibold text-sm sm:text-[15px] text-[var(--ink)] mt-1 cursor-pointer hover:text-[var(--crimson)] transition-colors ${
                      done ? 'line-through' : ''
                    }`}
                  >
                    {pickText(lang, item.titleEn, item.titleAr)}
                  </h3>

                  {(item.descriptionEn || item.descriptionAr) && (
                    <p className="text-xs text-[var(--ink-secondary)] mt-0.5 leading-relaxed">
                      {pickText(lang, item.descriptionEn, item.descriptionAr)}
                    </p>
                  )}

                  <div className="mt-2 flex items-center gap-3 text-[11px] text-[var(--ink-muted)]">
                    <span className="inline-flex items-center gap-1">
                      {item.tab === 'tasks' ? (
                        <ClipboardList className="w-3 h-3" />
                      ) : (
                        <FileText className="w-3 h-3" />
                      )}
                      {pickText(lang, c.nameEn, c.nameAr)}
                    </span>
                    {item.compressedBytes ? (
                      <span className="ltr-token font-mono">
                        {formatBytes(item.compressedBytes, lang)}
                      </span>
                    ) : null}
                  </div>
                </div>

                {item.url && item.format !== 'notice' && (
                  <button
                    type="button"
                    onClick={() => onOpenItem(item, c)}
                    className="h-9 px-3 rounded-xl text-xs font-semibold border border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--ink)] hover:border-[var(--crimson-ring)] hover:text-[var(--crimson)] shrink-0 transition-colors"
                  >
                    {t(lang, item.kind === 'quiz' ? 'startQuiz' : 'openViewer')}
                  </button>
                )}
              </motion.div>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}
