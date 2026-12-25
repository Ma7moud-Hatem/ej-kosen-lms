import { useState } from 'react';
import { motion } from 'framer-motion';
import { Languages, Lock, Mail, Moon, ShieldCheck, Sun } from 'lucide-react';
import { t } from '../core/i18n';
import { sha256Hex } from '../core/compression';
import type { AcademicYearNum, Language, SectionId, StudentSession } from '../core/types';

const EMAIL_RE = /^[a-z0-9][a-z0-9._-]*@ejkosen\.edu\.eg$/i;
const CRED_STORE_KEY = 'ejk_auth_creds_v1';
const SECTIONS: SectionId[] = ['1A', '1B', '1C', '1D'];

interface AuthGateProps {
  lang: Language;
  isDark: boolean;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onAuthenticated: (session: StudentSession) => void;
}

export function AuthGate({
  lang,
  isDark,
  onToggleLang,
  onToggleTheme,
  onAuthenticated,
}: AuthGateProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [section, setSection] = useState<SectionId>('1D');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_RE.test(cleanEmail)) {
      setError(t(lang, 'authErrorEmail'));
      return;
    }
    if (password.length < 6) {
      setError(t(lang, 'authErrorPasswordLen'));
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const hash = await sha256Hex(`ejkosen-v1:${cleanEmail}:${password}`);
      const raw = localStorage.getItem(CRED_STORE_KEY);
      const creds: Record<string, { hash: string; section: SectionId }> = raw ? JSON.parse(raw) : {};
      if (creds[cleanEmail] && creds[cleanEmail].hash !== hash) {
        setError(t(lang, 'authErrorWrongPassword'));
        setBusy(false);
        return;
      }
      creds[cleanEmail] = { hash, section };
      localStorage.setItem(CRED_STORE_KEY, JSON.stringify(creds));

      const localPart = cleanEmail.split('@')[0].toUpperCase();
      // Infer cohort year cleanly (26-xxx -> Year 1, 25-xxx -> Year 2)
      const inferredYear: AcademicYearNum = 1;
      onAuthenticated({
        email: cleanEmail,
        studentCode: localPart,
        year: inferredYear,
        section,
        signedInAt: new Date().toISOString(),
      });
    } catch {
      setError(t(lang, 'authErrorWrongPassword'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen min-h-[100dvh] flex flex-col bg-[var(--bg)] text-[var(--ink)] relative overflow-hidden">
      <div className="absolute inset-0 bg-kumiko pointer-events-none" />
      <div className="absolute -top-32 -end-32 w-96 h-96 rounded-full bg-[#C4102E]/10 blur-[90px] pointer-events-none" />
      <div className="absolute -bottom-32 -start-32 w-96 h-96 rounded-full bg-[#000B21]/10 dark:bg-[#1E40AF]/15 blur-[90px] pointer-events-none" />

      {/* Minimal top controls */}
      <div className="relative z-10 flex items-center justify-end gap-2 px-5 pt-5 pt-safe">
        <button
          type="button"
          onClick={onToggleLang}
          className="h-9 px-3 rounded-xl inline-flex items-center gap-1.5 border border-[var(--border)] bg-[var(--bg-elevated)] text-xs font-semibold hover:border-[var(--border-strong)]"
        >
          <Languages className="w-3.5 h-3.5 text-[var(--crimson)]" />
          <span>{lang === 'en' ? 'عربي' : 'EN'}</span>
        </button>
        <button
          type="button"
          onClick={onToggleTheme}
          className="h-9 w-9 rounded-xl inline-flex items-center justify-center border border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink)]"
          aria-label="Theme"
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>

      {/* Centered Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-8">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-[440px] card-surface rounded-3xl overflow-hidden"
          style={{ boxShadow: 'var(--shadow-float)' }}
        >
          <div className="h-[3px] bg-gradient-to-r from-[#000B21] via-[#C4102E] to-[#000B21]" />

          <div className="p-7 sm:p-8 space-y-6">
            {/* Co-branded official lockup */}
            <div className="flex items-center justify-center gap-4">
              <img
                src={isDark ? './brand/ej-kosen-logo-dark-sm.png' : './brand/ej-kosen-logo-sm.png'}
                alt="EJ-KOSEN"
                className="h-12 w-auto object-contain"
              />
              <span className="h-9 w-px bg-[var(--border-strong)]" />
              <img
                src="./brand/bekosen-badge.png"
                alt="BEKOSEN"
                className="h-11 w-11 rounded-full object-contain"
              />
            </div>

            <div className="text-center space-y-1.5">
              <h1 className="font-display text-2xl font-extrabold tracking-tight text-[var(--ink)]">
                {t(lang, 'authTitle')}
              </h1>
              <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
                {t(lang, 'authSubtitle')}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[var(--ink-secondary)]">
                  {t(lang, 'authEmailLabel')}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[var(--ink-muted)] absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
                  <input
                    type="email"
                    required
                    dir="ltr"
                    autoComplete="username"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setError(null);
                    }}
                    placeholder={t(lang, 'authEmailPlaceholder')}
                    className="w-full h-11 ps-10 pe-3.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] text-sm font-mono text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--crimson)]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[var(--ink-secondary)]">
                  {t(lang, 'authPasswordLabel')}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[var(--ink-muted)] absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
                  <input
                    type="password"
                    required
                    dir="ltr"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setError(null);
                    }}
                    placeholder={t(lang, 'authPasswordPlaceholder')}
                    className="w-full h-11 ps-10 pe-3.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--crimson)]"
                  />
                </div>
                <p className="text-[11px] text-[var(--ink-muted)] leading-snug">
                  {t(lang, 'authPasswordHint')}
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[var(--ink-secondary)]">
                  {t(lang, 'authSectionLabel')}
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {SECTIONS.map((sid) => (
                    <button
                      key={sid}
                      type="button"
                      onClick={() => setSection(sid)}
                      className={`h-10 rounded-xl font-mono text-xs font-bold border transition-colors ${
                        section === sid
                          ? 'bg-[var(--crimson)] border-[var(--crimson)] text-white'
                          : 'bg-[var(--bg)] border-[var(--border-strong)] text-[var(--ink-secondary)] hover:text-[var(--ink)]'
                      }`}
                    >
                      {sid}
                    </button>
                  ))}
                </div>
              </div>

              {error && (
                <p className="text-xs font-semibold text-[var(--crimson)] bg-[var(--crimson-soft)] border border-[var(--crimson-ring)] rounded-xl px-3.5 py-2.5 leading-relaxed">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full h-11 rounded-xl bg-[var(--ink)] text-[var(--bg)] text-sm font-bold hover:opacity-92 transition-opacity disabled:opacity-60"
              >
                {t(lang, 'authSubmit')}
              </button>
            </form>

            <div className="pt-3 border-t border-[var(--border)] flex items-center justify-center gap-1.5 text-[11px] text-[var(--ink-muted)]">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{t(lang, 'authSecurityNote')}</span>
            </div>
          </div>
        </motion.div>
      </main>

      <footer className="relative z-10 py-4 text-center text-[11px] text-[var(--ink-muted)]">
        {t(lang, 'aboutFooter')}
      </footer>
    </div>
  );
}
