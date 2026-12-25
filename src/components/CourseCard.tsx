import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  BellRing,
  CheckCircle2,
  ClipboardList,
  FileText,
  Pin,
  UserRound,
} from 'lucide-react';
import { pickText, t } from '../core/i18n';
import type { Course, Language, SectionId } from '../core/types';
import { CourseIcon, ProgressRing } from './CourseIcon';

interface CourseCardProps {
  course: Course;
  section: SectionId;
  lang: Language;
  index: number;
  materialsCount: number;
  tasksCount: number;
  alertsCount: number;
  studiedRatio: number; // 0..1
  cachedCount: number;
  isPinned: boolean;
  onTogglePin: (courseId: string) => void;
  onOpen: (courseId: string) => void;
}

export function CourseCard({
  course,
  section,
  lang,
  index,
  materialsCount,
  tasksCount,
  alertsCount,
  studiedRatio,
  cachedCount,
  isPinned,
  onTogglePin,
  onOpen,
}: CourseCardProps) {
  const prof = course.instructorsBySection[section];
  const totalItems = materialsCount + tasksCount;

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.36,
        delay: Math.min(index * 0.032, 0.32),
        ease: [0.22, 1, 0.36, 1],
      }}
      whileHover={{ y: -3 }}
      whileTap={{ scale: 0.99 }}
      onClick={() => onOpen(course.id)}
      className="card-surface card-surface-interactive group relative rounded-2xl p-5 flex flex-col justify-between cursor-pointer overflow-hidden"
    >
      {/* Subtle architectural accent bar */}
      <div
        className="absolute top-0 inset-x-0 h-[3px] opacity-85 group-hover:opacity-100 transition-opacity"
        style={{ backgroundColor: course.accent }}
      />

      {/* Corner pin & progress */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-11 h-11 rounded-xl flex items-center justify-center text-white shrink-0 shadow-sm transition-transform duration-200 group-hover:scale-105"
            style={{ backgroundColor: course.accent }}
          >
            <CourseIcon icon={course.icon} className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="ltr-token font-mono text-[11px] font-semibold tracking-wide text-[var(--ink-secondary)]">
                {course.code}
              </span>
              {course.isEditableSlot && (
                <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-[var(--bg-subtle)] text-[var(--ink-muted)]">
                  {t(lang, 'editableSlotBadge')}
                </span>
              )}
              {alertsCount > 0 && (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-[var(--crimson-soft)] text-[var(--crimson)]">
                  <BellRing className="w-2.5 h-2.5" />
                  {alertsCount}
                </span>
              )}
            </div>
            <h3 className="font-display text-[15.5px] font-bold leading-snug text-[var(--ink)] mt-0.5 line-clamp-2">
              {pickText(lang, course.nameEn, course.nameAr)}
            </h3>
          </div>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onTogglePin(course.id);
          }}
          className={`h-8 w-8 rounded-lg inline-flex items-center justify-center shrink-0 transition-colors ${
            isPinned
              ? 'text-[var(--crimson)] bg-[var(--crimson-soft)]'
              : 'text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink)] opacity-70 group-hover:opacity-100'
          }`}
          title={t(lang, 'pinItem')}
        >
          <Pin className={`w-3.5 h-3.5 ${isPinned ? 'fill-current' : ''}`} />
        </button>
      </div>

      {/* Section-mapped Instructor */}
      <div className="mt-4 pt-3.5 border-t border-[var(--border)] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-6 h-6 rounded-full bg-[var(--bg-subtle)] flex items-center justify-center text-[var(--ink-secondary)] shrink-0">
            <UserRound className="w-3.5 h-3.5" />
          </div>
          <p className="text-xs font-medium text-[var(--ink-secondary)] truncate">
            {pickText(lang, prof?.nameEn, prof?.nameAr) || '—'}
          </p>
        </div>
        <span className="ltr-token font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--ink-muted)] shrink-0">
          {section}
        </span>
      </div>

      {/* Compact Counts & Study Ring */}
      <div className="mt-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 text-[11.5px] font-medium text-[var(--ink-secondary)]">
          <span className="inline-flex items-center gap-1" title={t(lang, 'courseTabMaterials')}>
            <FileText className="w-3.5 h-3.5 opacity-70" />
            <span className="ltr-token font-mono tabular-nums">{materialsCount}</span>
          </span>
          <span className="inline-flex items-center gap-1" title={t(lang, 'courseTabTasks')}>
            <ClipboardList className="w-3.5 h-3.5 opacity-70" />
            <span className="ltr-token font-mono tabular-nums">{tasksCount}</span>
          </span>
          {cachedCount > 0 && (
            <span
              className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400"
              title={t(lang, 'savedOffline')}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span className="ltr-token font-mono tabular-nums">{cachedCount}</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {totalItems > 0 ? (
            <ProgressRing progress={studiedRatio} size={30} strokeWidth={2.75} color={course.accent}>
              <span className="font-mono text-[8.5px] font-bold text-[var(--ink-secondary)] tabular-nums">
                {Math.round(studiedRatio * 100)}
              </span>
            </ProgressRing>
          ) : (
            <ArrowUpRight className="w-4 h-4 text-[var(--ink-muted)] group-hover:text-[var(--ink)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all rtl:group-hover:-translate-x-0.5" />
          )}
        </div>
      </div>
    </motion.article>
  );
}
