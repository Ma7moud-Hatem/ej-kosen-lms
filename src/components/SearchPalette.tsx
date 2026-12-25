import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowUpRight, FileText, Search, X, BellRing, ClipboardList } from 'lucide-react';
import { pickText, t } from '../core/i18n';
import type { Course, CourseItem, Language, SectionId } from '../core/types';
import { formatBytes } from '../core/compression';
import { CourseIcon } from './CourseIcon';

interface SearchPaletteProps {
  open: boolean;
  lang: Language;
  section: SectionId;
  courses: Course[];
  items: CourseItem[];
  onClose: () => void;
  onSelectCourse: (courseId: string) => void;
  onOpenItem: (item: CourseItem, course: Course) => void;
}

export function SearchPalette({
  open,
  lang,
  section,
  courses,
  items,
  onClose,
  onSelectCourse,
  onOpenItem,
}: SearchPaletteProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const courseMap = useMemo(() => new Map(courses.map((c) => [c.id, c])), [courses]);

  const { matchedCourses, matchedItems } = useMemo(() => {
    const q = query.trim().toLowerCase();
    const sectionItems = items.filter(
      (i) => i.sections === 'all' || i.sections.includes(section)
    );
    if (!q) {
      return {
        matchedCourses: courses.slice(0, 6),
        matchedItems: sectionItems.slice(0, 6),
      };
    }
    const mc = courses.filter((c) => {
      const prof = c.instructorsBySection[section];
      const hay = [
        c.code,
        c.nameEn,
        c.nameAr,
        c.descriptionEn,
        c.descriptionAr,
        prof?.nameEn,
        prof?.nameAr,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
    const mi = sectionItems.filter((item) => {
      const c = courseMap.get(item.courseId);
      const hay = [
        item.titleEn,
        item.titleAr,
        item.descriptionEn,
        item.descriptionAr,
        item.kind,
        c?.code,
        c?.nameEn,
        c?.nameAr,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
    return { matchedCourses: mc.slice(0, 6), matchedItems: mi.slice(0, 14) };
  }, [query, courses, items, section, courseMap]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 backdrop-blur-sm px-4 pt-[10vh]"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: -16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.97 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-strong)] overflow-hidden"
            style={{ boxShadow: 'var(--shadow-float)' }}
          >
            {/* Search Input */}
            <div className="flex items-center gap-3 px-4 h-14 border-b border-[var(--border)]">
              <Search className="w-5 h-5 text-[var(--crimson)] shrink-0" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t(lang, 'searchPlaceholder')}
                className="flex-1 bg-transparent text-sm sm:text-base text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="p-1 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink)]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="text-[11px] font-mono px-2 py-1 rounded-lg border border-[var(--border)] text-[var(--ink-muted)] hover:text-[var(--ink)]"
              >
                ESC
              </button>
            </div>

            {/* Results */}
            <div className="max-h-[65vh] overflow-y-auto p-3 space-y-4">
              {matchedCourses.length === 0 && matchedItems.length === 0 ? (
                <div className="py-12 text-center">
                  <p className="font-semibold text-[var(--ink)]">{t(lang, 'noSearchMatches')}</p>
                  <p className="text-xs text-[var(--ink-muted)] mt-1">
                    {t(lang, 'noSearchDesc')}
                  </p>
                </div>
              ) : (
                <>
                  {matchedCourses.length > 0 && (
                    <div>
                      <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                        {t(lang, 'tabCourses')}
                      </p>
                      <div className="grid sm:grid-cols-2 gap-1.5">
                        {matchedCourses.map((c) => {
                          const prof = c.instructorsBySection[section];
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => {
                                onSelectCourse(c.id);
                                onClose();
                              }}
                              className="flex items-center gap-3 p-2.5 rounded-xl text-start hover:bg-[var(--bg-subtle)] transition-colors group"
                            >
                              <div
                                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-white"
                                style={{ backgroundColor: c.accent }}
                              >
                                <CourseIcon icon={c.icon} className="w-4 h-4" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <span className="ltr-token font-mono text-[10px] font-semibold text-[var(--ink-muted)]">
                                    {c.code}
                                  </span>
                                </div>
                                <p className="text-sm font-semibold text-[var(--ink)] truncate">
                                  {pickText(lang, c.nameEn, c.nameAr)}
                                </p>
                                <p className="text-[11px] text-[var(--ink-muted)] truncate">
                                  {pickText(lang, prof?.nameEn, prof?.nameAr)}
                                </p>
                              </div>
                              <ArrowUpRight className="w-4 h-4 text-[var(--ink-muted)] opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {matchedItems.length > 0 && (
                    <div>
                      <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                        {t(lang, 'courseTabMaterials')} &amp; {t(lang, 'courseTabTasks')}
                      </p>
                      <div className="space-y-1">
                        {matchedItems.map((item) => {
                          const c = courseMap.get(item.courseId);
                          if (!c) return null;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                onOpenItem(item, c);
                                onClose();
                              }}
                              className="w-full flex items-center gap-3 p-2.5 rounded-xl text-start hover:bg-[var(--bg-subtle)] transition-colors"
                            >
                              <div
                                className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                                style={{
                                  backgroundColor:
                                    item.kind === 'alert'
                                      ? 'var(--crimson-soft)'
                                      : `${c.accent}18`,
                                  color: item.kind === 'alert' ? 'var(--crimson)' : c.accent,
                                }}
                              >
                                {item.kind === 'alert' ? (
                                  <BellRing className="w-4 h-4" />
                                ) : item.tab === 'tasks' ? (
                                  <ClipboardList className="w-4 h-4" />
                                ) : (
                                  <FileText className="w-4 h-4" />
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-medium text-[var(--ink)] truncate">
                                  {pickText(lang, item.titleEn, item.titleAr)}
                                </p>
                                <div className="flex items-center gap-2 text-[11px] text-[var(--ink-muted)]">
                                  <span className="ltr-token font-mono font-medium">
                                    {c.code}
                                  </span>
                                  <span>·</span>
                                  <span>{pickText(lang, c.nameEn, c.nameAr)}</span>
                                  {item.compressedBytes && (
                                    <>
                                      <span>·</span>
                                      <span className="ltr-token font-mono">
                                        {formatBytes(item.compressedBytes, lang)}
                                      </span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
