import { motion } from 'framer-motion';
import {
  Bell,
  BookOpen,
  HardDriveDownload,
  LogOut,
  Moon,
  Search,
  Settings2,
  Sun,
  Languages,
} from 'lucide-react';
import { t } from '../core/i18n';
import type { Language, TopTab } from '../core/types';

interface HeaderProps {
  lang: Language;
  isDark: boolean;
  isOnline: boolean;
  studentCode?: string;
  activeTab: TopTab;
  updatesBadgeCount: number;
  cachedFileCount: number;
  hasUpdateBanner: boolean;
  onTabChange: (tab: TopTab) => void;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onOpenSearch: () => void;
  onOpenVault: () => void;
  onOpenAdmin: () => void;
  onOpenAbout: () => void;
  onSignOut: () => void;
  onGoHome: () => void;
}

export function Header({
  lang,
  isDark,
  studentCode,
  activeTab,
  updatesBadgeCount,
  cachedFileCount,
  hasUpdateBanner,
  onTabChange,
  onToggleLang,
  onToggleTheme,
  onOpenSearch,
  onOpenVault,
  onOpenAdmin,
  onOpenAbout,
  onSignOut,
  onGoHome,
}: HeaderProps) {
  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--bg-glass)] backdrop-blur-xl pt-safe">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Official Co-Branded EJ-KOSEN × BEKOSEN Mark */}
          <button
            type="button"
            onClick={onGoHome}
            className="flex items-center gap-2 sm:gap-2.5 group shrink-0 focus:outline-none"
            title={`${t(lang, 'brandFull')} × BEKOSEN`}
          >
            <img
              src={isDark ? './brand/ej-kosen-logo-dark-sm.png' : './brand/ej-kosen-logo-sm.png'}
              alt="EJ-KOSEN"
              className="h-8 sm:h-9.5 w-auto object-contain transition-transform duration-200 group-hover:scale-[1.03]"
            />
            <span className="h-6 w-px bg-[var(--border-strong)]" />
            <div className="flex items-center gap-1.5">
              <img
                src="./brand/bekosen-badge.png"
                alt="BEKOSEN"
                className="h-7 w-7 sm:h-8 sm:w-8 rounded-full object-contain shrink-0 transition-transform duration-200 group-hover:rotate-3"
              />
              <span className="hidden lg:flex flex-col text-start leading-none">
                <span className="ltr-token font-mono text-[10px] font-extrabold tracking-[0.12em] text-[var(--ink)]">
                  BEKOSEN
                </span>
                <span className="text-[9px] font-medium text-[var(--ink-muted)] mt-0.5">
                  {lang === 'ar' ? 'فريق بيكوزن' : 'by M. Hatem'}
                </span>
              </span>
            </div>
          </button>

          {/* Desktop 2-Tab Navigation Pill (strictly 2 primary tabs) */}
          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center p-1 rounded-full bg-[var(--bg-subtle)] border border-[var(--border)]"
          >
            <TabPill
              active={activeTab === 'courses'}
              onClick={() => onTabChange('courses')}
              icon={<BookOpen className="w-4 h-4" />}
              label={t(lang, 'tabCourses')}
            />
            <TabPill
              active={activeTab === 'updates'}
              onClick={() => onTabChange('updates')}
              icon={<Bell className="w-4 h-4" />}
              label={t(lang, 'tabUpdates')}
              badge={updatesBadgeCount}
            />
          </nav>

          {/* Compact Utility Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Clean Downloads pill */}
            <button
              type="button"
              onClick={onOpenVault}
              className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3 rounded-xl text-xs font-semibold border border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:border-[var(--border-strong)] transition-colors"
              title={t(lang, 'offlineVault')}
            >
              <HardDriveDownload className="w-3.5 h-3.5 text-[var(--crimson)]" />
              <span>{t(lang, 'offlineVault')}</span>
              {cachedFileCount > 0 && (
                <span className="ltr-token font-mono text-[10px] px-1.5 py-0.5 leading-none rounded-full bg-[var(--crimson-soft)] text-[var(--crimson)]">
                  {cachedFileCount}
                </span>
              )}
            </button>

            {/* Search Trigger */}
            <button
              type="button"
              onClick={onOpenSearch}
              className="h-9 px-2.5 sm:px-3 rounded-xl inline-flex items-center gap-2 border border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:border-[var(--border-strong)] transition-colors"
              aria-label={t(lang, 'searchShort')}
              title={`${t(lang, 'searchShort')} (⌘K)`}
            >
              <Search className="w-4 h-4" />
              <span className="hidden lg:inline text-xs font-medium text-[var(--ink-muted)]">
                ⌘K
              </span>
            </button>

            {/* Offline Vault icon (mobile visible) */}
            <button
              type="button"
              onClick={onOpenVault}
              className="relative sm:hidden h-9 w-9 rounded-xl inline-flex items-center justify-center border border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink)]"
              aria-label={t(lang, 'offlineVault')}
            >
              <HardDriveDownload className="w-4 h-4" />
              {cachedFileCount > 0 && (
                <span className="absolute -top-1 -end-1 min-w-[16px] h-4 px-1 rounded-full bg-[var(--crimson)] text-white text-[9px] font-mono font-semibold flex items-center justify-center">
                  {cachedFileCount}
                </span>
              )}
            </button>

            {/* Language Toggle */}
            <button
              type="button"
              onClick={onToggleLang}
              className="h-9 px-2.5 rounded-xl inline-flex items-center gap-1.5 border border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--ink)] text-xs font-semibold hover:border-[var(--border-strong)] transition-colors"
              title="Switch language"
            >
              <Languages className="w-3.5 h-3.5 text-[var(--crimson)]" />
              <span>{lang === 'en' ? 'عربي' : 'EN'}</span>
            </button>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={onToggleTheme}
              className="h-9 w-9 rounded-xl inline-flex items-center justify-center border border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:border-[var(--border-strong)] transition-colors"
              aria-label={isDark ? t(lang, 'lightMode') : t(lang, 'darkMode')}
              title={isDark ? t(lang, 'lightMode') : t(lang, 'darkMode')}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Admin Studio Button */}
            <button
              type="button"
              onClick={onOpenAdmin}
              className="relative h-9 w-9 rounded-xl inline-flex items-center justify-center border border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--crimson)] hover:border-[var(--crimson-ring)] transition-colors"
              aria-label={t(lang, 'adminStudio')}
              title={t(lang, 'adminStudio')}
            >
              <Settings2 className="w-4 h-4" />
              {hasUpdateBanner && (
                <span className="absolute top-1.5 end-1.5 w-2 h-2 rounded-full bg-[var(--crimson)]" />
              )}
            </button>

            {/* Student Account / Sign out */}
            {studentCode && (
              <button
                type="button"
                onClick={onSignOut}
                className="hidden lg:inline-flex h-9 px-2.5 rounded-xl items-center gap-1.5 border border-[var(--border)] bg-[var(--bg-elevated)] text-[11px] font-mono font-semibold text-[var(--ink-secondary)] hover:text-[var(--crimson)] hover:border-[var(--crimson-ring)] transition-colors"
                title={`${studentCode} · ${t(lang, 'authSignOut')}`}
              >
                <span className="ltr-token">{studentCode}</span>
                <LogOut className="w-3.5 h-3.5" />
              </button>
            )}

            {/* Subtle Info / Institute trigger on desktop */}
            <button
              type="button"
              onClick={onOpenAbout}
              className="hidden xl:inline-flex h-9 px-2.5 rounded-xl items-center text-[11px] font-mono font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--bg-subtle)] transition-colors"
              title={t(lang, 'aboutInstitute')}
            >
              v1.0
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Floating 2-Tab Pill Navigation (strictly 2 primary tabs, thumb-friendly) */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-40 pointer-events-none flex justify-center px-4 pb-safe">
        <nav
          aria-label="Mobile Navigation"
          className="pointer-events-auto flex items-center gap-1 p-1.5 rounded-full bg-[var(--bg-elevated)]/92 backdrop-blur-xl border border-[var(--border-strong)]"
          style={{ boxShadow: 'var(--shadow-float)' }}
        >
          <MobileTabPill
            active={activeTab === 'courses'}
            onClick={() => onTabChange('courses')}
            icon={<BookOpen className="w-4 h-4" />}
            label={t(lang, 'tabCourses')}
          />
          <MobileTabPill
            active={activeTab === 'updates'}
            onClick={() => onTabChange('updates')}
            icon={<Bell className="w-4 h-4" />}
            label={t(lang, 'tabUpdates')}
            badge={updatesBadgeCount}
          />
        </nav>
      </div>
    </>
  );
}

function TabPill({
  active,
  onClick,
  icon,
  label,
  badge = 0,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  badge?: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative h-9 px-4 rounded-full inline-flex items-center gap-2 text-sm font-semibold transition-colors ${
        active ? 'text-[var(--ink)]' : 'text-[var(--ink-secondary)] hover:text-[var(--ink)]'
      }`}
    >
      {active && (
        <motion.span
          layoutId="ejk-top-tab-pill"
          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
          className="absolute inset-0 rounded-full bg-[var(--bg-elevated)] border border-[var(--border)] shadow-sm"
        />
      )}
      <span className="relative z-10 inline-flex items-center gap-2">
        <span className={active ? 'text-[var(--crimson)]' : ''}>{icon}</span>
        <span>{label}</span>
        {badge > 0 && (
          <span className="ltr-token font-mono text-[10px] font-semibold px-1.5 py-0.5 leading-none rounded-full bg-[var(--crimson)] text-white">
            {badge > 99 ? '99+' : badge}
          </span>
        )}
      </span>
    </button>
  );
}

function MobileTabPill({
  active,
  onClick,
  icon,
  label,
  badge = 0,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  badge?: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative h-11 px-6 rounded-full inline-flex items-center gap-2 text-sm font-semibold transition-colors ${
        active ? 'text-white' : 'text-[var(--ink-secondary)]'
      }`}
    >
      {active && (
        <motion.span
          layoutId="ejk-mobile-tab-pill"
          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
          className="absolute inset-0 rounded-full bg-[var(--crimson)]"
        />
      )}
      <span className="relative z-10 inline-flex items-center gap-2">
        {icon}
        <span>{label}</span>
        {badge > 0 && (
          <span
            className={`ltr-token font-mono text-[10px] font-bold px-1.5 py-0.5 leading-none rounded-full ${
              active ? 'bg-white text-[var(--crimson)]' : 'bg-[var(--crimson)] text-white'
            }`}
          >
            {badge > 99 ? '99+' : badge}
          </span>
        )}
      </span>
    </button>
  );
}
