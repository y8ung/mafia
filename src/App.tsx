import { useCallback, useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { MotionConfig, motion } from 'motion/react';
import { PhysicalButton, triggerHaptic } from './components/PhysicalControl';
import { ScrollArtifact } from './components/ScrollArtifact';
import { getCopy, type Language, type ThemeMode } from './i18n';
import type { RosterPayload } from './types/roster';
import { soundEngine } from './utils/soundEngine';

const API_BASE = 'https://mafia-e6uj.onrender.com';

const EMPTY_ROSTER: RosterPayload = {
  guildId: null,
  guildName: 'Mafia Family',
  guildIconUrl: null,
  syncedAt: null,
  syncSource: 'none',
  members: [],
};

export default function App() {
  const [isOpen, setIsOpen] = useState(false);
  const [roster, setRoster] = useState<RosterPayload>(EMPTY_ROSTER);
  const [isLoading, setIsLoading] = useState(true);
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem('mafia-theme') : null;
    return saved === 'light' ? 'light' : 'dark';
  });
  const [lang, setLang] = useState<Language>(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem('mafia-lang') : null;
    return saved === 'ar' ? 'ar' : 'en';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    window.localStorage.setItem('mafia-theme', theme);
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = lang === 'ar' ? 'rtl' : 'ltr';
    window.localStorage.setItem('mafia-lang', lang);
  }, [lang]);

  const fetchSyncedMembers = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/members`);
      if (!res.ok) return;
      const data = (await res.json()) as RosterPayload;
      if (Array.isArray(data.members)) {
        setRoster(data);
      }
    } catch {
      // Keep current state if request fails
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchSyncedMembers();
    const intervalId = window.setInterval(() => {
      void fetchSyncedMembers();
    }, 30_000);
    return () => window.clearInterval(intervalId);
  }, [fetchSyncedMembers]);

  const handleOpenScroll = () => {
    if (isOpen) return;
    triggerHaptic(10);
    soundEngine.playScrollUnfurl();
    setIsOpen(true);
    void fetchSyncedMembers();
  };

  const handleCloseScroll = () => {
    if (!isOpen) return;
    triggerHaptic(7);
    soundEngine.playScrollRollUp();
    setIsOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const copy = getCopy(lang);

  return (
    <MotionConfig reducedMotion="user">
      <div className="stage-canvas relative min-h-screen w-full text-neutral-950 transition-colors duration-250 dark:text-neutral-100">
        <motion.div
          dir="ltr"
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="fixed top-4 right-4 z-40 flex items-center gap-2 sm:top-6 sm:right-6"
        >
          <div
            role="group"
            aria-label="Language"
            className="flex items-center border border-neutral-300 bg-white/90 p-0.5 backdrop-blur-xs dark:border-neutral-800 dark:bg-neutral-950/90"
          >
            {(['en', 'ar'] as const).map((code) => {
              const active = lang === code;
              return (
                <PhysicalButton
                  key={code}
                  magneticStrength={1.5}
                  tiltStrength={8}
                  hapticMs={6}
                  onClick={() => setLang(code)}
                  className={`cursor-pointer px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors shrink-0 ${
                    active
                      ? 'text-white dark:text-neutral-950'
                      : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="lang-active-bg"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 bg-neutral-950 dark:bg-white"
                    />
                  )}
                  <span className="relative z-10">{code === 'en' ? 'EN' : 'العربية'}</span>
                </PhysicalButton>
              );
            })}
          </div>

          <div
            role="group"
            aria-label="Theme mode"
            className="flex items-center border border-neutral-300 bg-white/90 p-0.5 backdrop-blur-xs dark:border-neutral-800 dark:bg-neutral-950/90"
          >
            <PhysicalButton
              magneticStrength={1.5}
              tiltStrength={8}
              hapticMs={6}
              onClick={() => setTheme('dark')}
              aria-label={copy.darkLabel}
              className={`inline-flex cursor-pointer items-center gap-1.5 px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors shrink-0 ${
                theme === 'dark'
                  ? 'text-white dark:text-neutral-950'
                  : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white'
              }`}
            >
              {theme === 'dark' && (
                <motion.span
                  layoutId="theme-active-bg"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 bg-neutral-950 dark:bg-white"
                />
              )}
              <motion.span
                className="relative z-10 inline-flex"
                animate={{ rotate: theme === 'dark' ? 0 : -20, scale: theme === 'dark' ? 1 : 0.92 }}
                transition={{ type: 'spring', stiffness: 360, damping: 24 }}
              >
                <Moon className="h-3.5 w-3.5" />
              </motion.span>
              <span className="relative z-10">{copy.darkLabel}</span>
            </PhysicalButton>
            <PhysicalButton
              magneticStrength={1.5}
              tiltStrength={8}
              hapticMs={6}
              onClick={() => setTheme('light')}
              aria-label={copy.lightLabel}
              className={`inline-flex cursor-pointer items-center gap-1.5 px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors shrink-0 ${
                theme === 'light'
                  ? 'text-white dark:text-neutral-950'
                  : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white'
              }`}
            >
              {theme === 'light' && (
                <motion.span
                  layoutId="theme-active-bg"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 bg-neutral-950 dark:bg-white"
                />
              )}
              <motion.span
                className="relative z-10 inline-flex"
                animate={{ rotate: theme === 'light' ? 0 : 45, scale: theme === 'light' ? 1 : 0.92 }}
                transition={{ type: 'spring', stiffness: 360, damping: 24 }}
              >
                <Sun className="h-3.5 w-3.5" />
              </motion.span>
              <span className="relative z-10">{copy.lightLabel}</span>
            </PhysicalButton>
          </div>
        </motion.div>

        <main className="w-full">
          <ScrollArtifact
            lang={lang}
            isOpen={isOpen}
            isLoading={isLoading}
            members={roster.members}
            inviteMemberCount={roster.inviteMemberCount}
            inviteOnlineCount={roster.inviteOnlineCount}
            onOpen={handleOpenScroll}
            onClose={handleCloseScroll}
          />
        </main>
      </div>
    </MotionConfig>
  );
}
