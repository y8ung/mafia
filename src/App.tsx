import { useCallback, useEffect, useState } from 'react';
import { Moon, Sun, Volume2, VolumeX } from 'lucide-react';
import { MotionConfig, motion } from 'motion/react';
import { PhysicalButton, triggerHaptic } from './components/PhysicalControl';
import { ScrollArtifact } from './components/ScrollArtifact';
import { ServerChronometer } from './components/ServerChronometer';
import { getCopy, type Language, type ThemeMode } from './i18n';
import type { RosterPayload } from './types/roster';
import { soundEngine } from './utils/soundEngine';

// Server that runs Express API (Render). Used as fallback when GitHub Pages
// cannot serve /api/members (it's a static host).
const FALLBACK_API_BASE = 'https://mafia-e6uj.onrender.com';
const DEFAULT_GUILD_ID = '1580323520762744834';

function decodeSnowflakeIso(id: string | null | undefined): string {
  const target = id && /^\d{17,20}$/.test(id) ? id : DEFAULT_GUILD_ID;
  try {
    const ms = Number((BigInt(target) >> 22n) + 1420070400000n);
    if (Number.isFinite(ms)) return new Date(ms).toISOString();
  } catch {}
  return '2026-12-09T20:41:23.758Z';
}

const EMPTY_ROSTER: RosterPayload = {
  guildId: DEFAULT_GUILD_ID,
  guildName: 'Mafia Family',
  guildIconUrl: null,
  createdAt: decodeSnowflakeIso(DEFAULT_GUILD_ID),
  syncedAt: null,
  syncSource: 'none',
  activityStats: null,
  members: [],
};

export default function App() {
  const [isOpen, setIsOpen] = useState(false);
  const [roster, setRoster] = useState<RosterPayload>(EMPTY_ROSTER);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [isMuted, setIsMuted] = useState(() => soundEngine.isMuted());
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
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    window.localStorage.setItem('mafia-theme', theme);
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.title =
      lang === 'ar' ? 'MafiaRegistry — السجل الرسمي' : 'MafiaRegistry — Official Family Registry';
    window.localStorage.setItem('mafia-lang', lang);

    if (typeof window !== 'undefined') {
      let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
      if (!canonical) {
        canonical = document.createElement('link');
        canonical.rel = 'canonical';
        document.head.appendChild(canonical);
      }
      canonical.href = window.location.origin + window.location.pathname;
    }
  }, [lang]);

  const fetchSyncedMembers = useCallback(async (options?: { manual?: boolean }) => {
    if (options?.manual) setIsRefreshing(true);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 14_000);
    try {
      const qs = options?.manual ? '?refresh=1' : '';

      // Order matters:
      // 1) Same-origin /api/members — works when app is served by Express (Render / local)
      // 2) Render API — works when frontend is on GitHub Pages
      // 3) /roster.json — static snapshot bundled at build time (works offline / Render asleep)
      const endpoints = [
        `/api/members${qs}`,
        `${FALLBACK_API_BASE}/api/members`,
        `/roster.json`,
      ];

      let loaded = false;

      for (const url of endpoints) {
        try {
          const res = await fetch(url, { signal: controller.signal, cache: 'no-store' });
          const contentType = res.headers.get('content-type') ?? '';
          if (!res.ok || !contentType.includes('application/json')) continue;

          const data = (await res.json()) as RosterPayload;
          if (Array.isArray(data.members) && data.members.length > 0) {
            setRoster(data);
            setHasError(false);
            loaded = true;
            break;
          }
        } catch {
          // try next endpoint
        }
      }

      if (!loaded) setHasError(true);
    } finally {
      window.clearTimeout(timeoutId);
      setIsLoading(false);
      if (options?.manual) setIsRefreshing(false);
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

  const handleToggleSound = useCallback(() => {
    setIsMuted((prev) => {
      const nextMuted = !prev;
      soundEngine.setMuted(nextMuted);
      if (!nextMuted) {
        soundEngine.unlock();
        soundEngine.playToggleSwitch(true);
      }
      return nextMuted;
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const isTyping =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable;
      if (isTyping) return;

      const key = e.key.toLowerCase();
      if (key === 'm') {
        e.preventDefault();
        handleToggleSound();
      } else if (key === 't') {
        e.preventDefault();
        setTheme((prev) => {
          const next = prev === 'dark' ? 'light' : 'dark';
          triggerHaptic(6);
          soundEngine.playToggleSwitch(next === 'light');
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleToggleSound]);

  const handleRefresh = () => {
    soundEngine.playPageTurn();
    void fetchSyncedMembers({ manual: true });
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
          className="fixed top-3 right-3 z-40 flex items-center gap-1.5 sm:top-6 sm:right-6 sm:gap-2"
        >
          <PhysicalButton
            magneticStrength={1.5}
            tiltStrength={8}
            hapticMs={6}
            soundMode="none"
            onClick={handleToggleSound}
            aria-pressed={!isMuted}
            aria-label={isMuted ? copy.soundOffLabel : copy.soundOnLabel}
            title={isMuted ? copy.soundOffLabel : copy.soundOnLabel}
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center border border-neutral-300/90 bg-white/88 text-neutral-700 shadow-[0_8px_24px_rgba(0,0,0,0.06)] backdrop-blur-xs transition-colors hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:border-neutral-800 dark:bg-neutral-950/88 dark:text-neutral-300 dark:shadow-[0_12px_32px_rgba(0,0,0,0.55)] dark:hover:text-white dark:focus-visible:outline-white shrink-0"
          >
            {isMuted ? (
              <VolumeX className="relative z-10 h-3.5 w-3.5 opacity-60" />
            ) : (
              <Volume2 className="relative z-10 h-3.5 w-3.5" />
            )}
          </PhysicalButton>

          <div
            role="group"
            aria-label="Language"
            className="flex items-center border border-neutral-300/90 bg-white/88 p-0.5 shadow-[0_8px_24px_rgba(0,0,0,0.06)] backdrop-blur-xs dark:border-neutral-800 dark:bg-neutral-950/88 dark:shadow-[0_12px_32px_rgba(0,0,0,0.55)]"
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
                  className={`cursor-pointer px-2.5 py-2 text-xs font-medium whitespace-nowrap transition-colors shrink-0 sm:px-3 ${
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
            className="flex items-center border border-neutral-300/90 bg-white/88 p-0.5 shadow-[0_8px_24px_rgba(0,0,0,0.06)] backdrop-blur-xs dark:border-neutral-800 dark:bg-neutral-950/88 dark:shadow-[0_12px_32px_rgba(0,0,0,0.55)]"
          >
            <PhysicalButton
              magneticStrength={1.5}
              tiltStrength={8}
              hapticMs={6}
              soundMode="toggle-dark"
              onClick={() => setTheme('dark')}
              aria-label={copy.darkLabel}
              className={`inline-flex cursor-pointer items-center gap-1.5 px-2.5 py-2 text-xs font-medium whitespace-nowrap transition-colors shrink-0 sm:px-3 ${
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
              <span className="relative z-10 hidden sm:inline">{copy.darkLabel}</span>
            </PhysicalButton>
            <PhysicalButton
              magneticStrength={1.5}
              tiltStrength={8}
              hapticMs={6}
              soundMode="toggle-bright"
              onClick={() => setTheme('light')}
              aria-label={copy.lightLabel}
              className={`inline-flex cursor-pointer items-center gap-1.5 px-2.5 py-2 text-xs font-medium whitespace-nowrap transition-colors shrink-0 sm:px-3 ${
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
              <span className="relative z-10 hidden sm:inline">{copy.lightLabel}</span>
            </PhysicalButton>
          </div>
        </motion.div>

        <div className="pointer-events-none fixed top-3 left-3 z-30 hidden md:block sm:top-6 sm:left-6">
          <div className="pointer-events-auto">
            <ServerChronometer
              lang={lang}
              createdAtIso={roster.createdAt ?? decodeSnowflakeIso(roster.guildId)}
              isGlobalMuted={isMuted}
            />
          </div>
        </div>

        <main className="w-full">
          <div className="flex justify-center px-3 pt-16 pb-1 md:hidden">
            <ServerChronometer
              lang={lang}
              createdAtIso={roster.createdAt ?? decodeSnowflakeIso(roster.guildId)}
              isGlobalMuted={isMuted}
            />
          </div>
          <ScrollArtifact
            lang={lang}
            isOpen={isOpen}
            isLoading={isLoading}
            isRefreshing={isRefreshing}
            hasError={hasError}
            syncedAt={roster.syncedAt}
            members={roster.members}
            activityStats={roster.activityStats}
            inviteMemberCount={roster.inviteMemberCount}
            inviteOnlineCount={roster.inviteOnlineCount}
            onOpen={handleOpenScroll}
            onClose={handleCloseScroll}
            onRefresh={handleRefresh}
          />
        </main>
      </div>
    </MotionConfig>
  );
}
