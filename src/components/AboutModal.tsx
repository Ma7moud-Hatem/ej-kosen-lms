import { motion, AnimatePresence } from 'framer-motion';
import {
  Cpu,
  Download,
  ExternalLink,
  Layers,
  MapPin,
  Rocket,
  Shield,
  Sun,
  X,
  Bot,
} from 'lucide-react';
import { t } from '../core/i18n';
import type { Catalog, Language } from '../core/types';

interface AboutModalProps {
  open: boolean;
  lang: Language;
  isDark: boolean;
  catalog: Catalog;
  onClose: () => void;
}

export function AboutModal({ open, lang, isDark, catalog, onClose }: AboutModalProps) {
  const notes = lang === 'ar' ? catalog.meta.releaseNotesAr : catalog.meta.releaseNotesEn;

  const programs = [
    { icon: Cpu, label: t(lang, 'programAI'), color: '#25466E' },
    { icon: Bot, label: t(lang, 'programRobotics'), color: '#B50F31' },
    { icon: Layers, label: t(lang, 'programMicro'), color: '#6E355B' },
    { icon: Sun, label: t(lang, 'programEnergy'), color: '#1B6B5F' },
  ];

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
            <div className="relative px-6 pt-6 pb-5 border-b border-[var(--border)] bg-kumiko">
              <button
                type="button"
                onClick={onClose}
                className="absolute top-4 end-4 h-9 w-9 rounded-xl inline-flex items-center justify-center bg-[var(--bg-elevated)] border border-[var(--border)] text-[var(--ink-secondary)]"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="flex items-center gap-4">
                <img
                  src={isDark ? './brand/ej-kosen-logo-dark-sm.png' : './brand/ej-kosen-logo-sm.png'}
                  alt="EJ-KOSEN"
                  className="h-12 sm:h-14 w-auto object-contain"
                />
                <span className="h-10 w-px bg-[var(--border-strong)]" />
                <img
                  src="./brand/bekosen-badge.png"
                  alt="BEKOSEN"
                  className="h-12 w-12 sm:h-14 sm:w-14 rounded-full object-contain shadow-md"
                />
              </div>
              <div className="mt-3 flex items-center gap-3 flex-wrap text-xs text-[var(--ink-secondary)]">
                <span className="inline-flex items-center gap-1 font-medium">
                  <MapPin className="w-3.5 h-3.5 text-[var(--crimson)]" />
                  {t(lang, 'campus')}
                </span>
                <span className="ltr-token font-mono px-2 py-0.5 rounded-full bg-[var(--crimson-soft)] text-[var(--crimson)] font-semibold">
                  v{catalog.meta.appVersion}
                </span>
                <span className="ltr-token font-mono text-[var(--ink-muted)]">
                  rev #{catalog.meta.dataRevision}
                </span>
              </div>
            </div>

            <div className="overflow-y-auto p-6 space-y-5">
              <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
                {t(lang, 'aboutMission')}
              </p>

              {/* 4 Specializations */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)] mb-2.5">
                  {t(lang, 'aboutPrograms')}
                </h3>
                <div className="grid grid-cols-2 gap-2.5">
                  {programs.map(({ icon: Icon, label, color }) => (
                    <div
                      key={label}
                      className="flex items-center gap-2.5 p-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border)]"
                    >
                      <div
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-white shrink-0"
                        style={{ backgroundColor: color }}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className="text-xs font-semibold text-[var(--ink)] leading-snug">
                        {label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Release Notes */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)] mb-2 flex items-center gap-1.5">
                  <Rocket className="w-3.5 h-3.5 text-[var(--crimson)]" />
                  {t(lang, 'aboutChangelog')}
                </h3>
                <ul className="space-y-1.5">
                  {notes.map((n, i) => (
                    <li key={i} className="text-xs text-[var(--ink-secondary)] flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--crimson)] mt-1.5 shrink-0" />
                      <span>{n}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Creator & BEKOSEN Team Card */}
              <div className="rounded-2xl p-4 bg-[#000B21] text-[#F4F6FA] border border-[#C4102E]/40 flex items-center gap-4 shadow-lg">
                <img
                  src="./brand/bekosen-logo.jpg"
                  alt="BEKOSEN Team"
                  className="w-16 h-16 rounded-2xl object-cover shrink-0 border border-white/15"
                />
                <div className="min-w-0 flex-1">
                  <p className="ltr-token font-mono text-[10px] font-bold tracking-[0.18em] uppercase text-[#FF4D6A]">
                    {lang === 'ar' ? 'التطوير والهندسة' : 'CREATED & ENGINEERED BY'}
                  </p>
                  <p className="font-display text-base font-extrabold text-white mt-0.5">
                    {lang === 'ar' ? 'محمود حاتم' : 'Mahmoud Hatem'}
                  </p>
                  <p className="text-xs text-[#A5B2CC] mt-0.5">
                    {lang === 'ar'
                      ? 'تحت مظلة فريق بيكوزن (BEKOSEN) · لطلاب معهد الكوزن'
                      : 'Under Team BEKOSEN · For Egypt-Japan KOSEN'}
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border)] flex items-start gap-2.5">
                <Shield className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
                  {t(lang, 'aboutArchitecture')}
                </p>
              </div>

              <div className="flex flex-wrap gap-2.5 pt-1">
                {catalog.meta.apkDownloadUrl && (
                  <a
                    href={catalog.meta.apkDownloadUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1 min-w-[160px] h-10 px-4 rounded-xl inline-flex items-center justify-center gap-2 text-xs font-bold bg-[var(--crimson)] text-white hover:bg-[#940C28]"
                  >
                    <Download className="w-4 h-4" />
                    <span>
                      {t(lang, 'downloadApk')} ({catalog.meta.apkSizeLabel})
                    </span>
                  </a>
                )}
                <a
                  href={catalog.meta.driveVaultUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 min-w-[160px] h-10 px-4 rounded-xl inline-flex items-center justify-center gap-2 text-xs font-bold border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--ink)] hover:border-[var(--crimson)]"
                >
                  <ExternalLink className="w-4 h-4 text-[var(--crimson)]" />
                  <span>{t(lang, 'openDriveVault')}</span>
                </a>
              </div>

              <p className="text-[11px] text-center text-[var(--ink-muted)] pt-1">
                {t(lang, 'aboutFooter')}
              </p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
