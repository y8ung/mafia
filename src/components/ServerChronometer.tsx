import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Volume2, VolumeX } from 'lucide-react';
import { getCopy, type Language } from '../i18n';
import { soundEngine } from '../utils/soundEngine';
import { PhysicalButton, triggerHaptic } from './PhysicalControl';

interface ServerChronometerProps {
  lang: Language;
  createdAtIso: string;
  isGlobalMuted: boolean;
}

interface ElapsedBreakdown {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalSeconds: number;
}

function getElapsed(createdMs: number, nowMs: number): ElapsedBreakdown {
  const diffSec = Math.max(0, Math.floor((nowMs - createdMs) / 1000));
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const minutes = Math.floor((diffSec % 3600) / 60);
  const seconds = diffSec % 60;
  return { days, hours, minutes, seconds, totalSeconds: diffSec };
}

function RollingChar({ char }: { char: string }) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <span className="odometer-mask relative inline-flex h-[1.35em] w-[0.65em] items-center justify-center overflow-hidden">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={char}
          initial={prefersReducedMotion ? { opacity: 1 } : { y: '70%', opacity: 0, filter: 'blur(1.5px)' }}
          animate={{ y: '0%', opacity: 1, filter: 'blur(0px)' }}
          exit={prefersReducedMotion ? { opacity: 0 } : { y: '-70%', opacity: 0, filter: 'blur(1.5px)' }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="inline-block font-mono tabular-nums"
        >
          {char}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

function OdometerUnit({
  value,
  suffix,
  padLength = 2,
}: {
  value: number;
  suffix: string;
  padLength?: number;
}) {
  const chars = String(value).padStart(padLength, '0').split('');
  return (
    <span className="inline-flex items-baseline gap-0.5">
      <span className="inline-flex items-center text-[15px] font-medium tracking-tight text-neutral-950 dark:text-white sm:text-base">
        {chars.map((ch, idx) => (
          <RollingChar key={`${idx}-${chars.length}`} char={ch} />
        ))}
      </span>
      <span className="font-mono text-[9px] tracking-wider text-neutral-500 uppercase dark:text-neutral-400">
        {suffix}
      </span>
    </span>
  );
}

function SwissSecondsDial({ seconds }: { seconds: number }) {
  const prefersReducedMotion = useReducedMotion();
  const radius = 15.5;
  const circumference = 2 * Math.PI * radius;
  const progress = (seconds % 60) / 60;
  const dashOffset = circumference * (1 - progress);
  const angleDeg = seconds * 6;

  return (
    <div
      aria-hidden="true"
      className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-neutral-400/65 bg-white/90 p-1 shadow-[0_8px_22px_rgba(0,0,0,0.08)] ring-1 ring-inset ring-black/[0.05] backdrop-blur-xs dark:border-neutral-700/90 dark:bg-neutral-950/90 dark:shadow-[0_10px_28px_rgba(0,0,0,0.7)] dark:ring-white/[0.08]"
    >
      {/* Subtle watch crown at 12 o'clock */}
      <span className="pointer-events-none absolute -top-[3.5px] left-1/2 h-[3px] w-2 -translate-x-1/2 rounded-t-[1px] border-x border-t border-neutral-500/70 bg-neutral-300 dark:border-neutral-600 dark:bg-neutral-700" />

      <svg viewBox="0 0 40 40" className="h-full w-full -rotate-90">
        {/* Outer dial hairline */}
        <circle
          cx="20"
          cy="20"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="0.9"
          className="text-black/10 dark:text-white/10"
        />
        {/* Inner chapter ring */}
        <circle
          cx="20"
          cy="20"
          r="11.2"
          fill="none"
          stroke="currentColor"
          strokeWidth="0.5"
          className="text-black/[0.07] dark:text-white/[0.08]"
        />
        {/* 60 precision graduations (12 major, 48 minor) */}
        {Array.from({ length: 60 }).map((_, i) => {
          const isHour = i % 5 === 0;
          const isCardinal = i % 15 === 0;
          const a = (i * 6 * Math.PI) / 180;
          const innerR = isCardinal ? 11.4 : isHour ? 12.2 : 13.5;
          const outerR = 14.7;
          const x1 = 20 + Math.cos(a) * innerR;
          const y1 = 20 + Math.sin(a) * innerR;
          const x2 = 20 + Math.cos(a) * outerR;
          const y2 = 20 + Math.sin(a) * outerR;
          return (
            <line
              key={i}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="currentColor"
              strokeWidth={isCardinal ? '1.1' : isHour ? '0.75' : '0.4'}
              className={
                isHour
                  ? 'text-neutral-600/75 dark:text-neutral-300/70'
                  : 'text-neutral-400/35 dark:text-neutral-600/45'
              }
            />
          );
        })}
        {/* Active 60-second progress arc */}
        <motion.circle
          cx="20"
          cy="20"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeDasharray={circumference}
          animate={{ strokeDashoffset: dashOffset }}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { duration: seconds === 0 ? 0.25 : 0.45, ease: [0.22, 1, 0.36, 1] }
          }
          className="text-neutral-950 dark:text-white"
        />
      </svg>

      {/* Escapement second hand with balanced counterweight tail */}
      <motion.span
        animate={{ rotate: angleDeg }}
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : { type: 'spring', stiffness: 300, damping: 21 }
        }
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
      >
        <span className="relative h-7 w-[1.25px] -translate-y-[3px] rounded-full bg-neutral-950 dark:bg-white">
          <span className="absolute -bottom-[2px] left-1/2 h-2 w-[2px] -translate-x-1/2 rounded-full bg-neutral-700 dark:bg-neutral-300" />
        </span>
      </motion.span>
      <span className="pointer-events-none absolute h-1.5 w-1.5 rounded-full border border-white/80 bg-neutral-950 dark:border-neutral-950 dark:bg-white" />
    </div>
  );
}

export function ServerChronometer({
  lang,
  createdAtIso,
  isGlobalMuted,
}: ServerChronometerProps) {
  const copy = getCopy(lang);
  const createdMs = useMemo(() => {
    const parsed = Date.parse(createdAtIso);
    return Number.isFinite(parsed) ? parsed : Date.parse('2026-12-09T20:41:23.758Z');
  }, [createdAtIso]);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [tickEnabled, setTickEnabled] = useState(() => {
    if (typeof window === 'undefined') return true;
    return window.localStorage.getItem('mafia-timer-tick') !== 'off';
  });

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      const nextNow = Date.now();
      setNowMs(nextNow);
      const nextElapsed = getElapsed(createdMs, nextNow);
      if (tickEnabled && !isGlobalMuted) {
        soundEngine.playClockTick(nextElapsed.seconds === 0, nextElapsed.totalSeconds);
      }
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [createdMs, tickEnabled, isGlobalMuted]);

  const elapsed = useMemo(() => getElapsed(createdMs, nowMs), [createdMs, nowMs]);

  const foundedFormatted = useMemo(() => {
    const d = new Date(createdMs);
    return d.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }, [createdMs, lang]);

  const handleToggleTick = () => {
    const next = !tickEnabled;
    setTickEnabled(next);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('mafia-timer-tick', next ? 'on' : 'off');
    }
    triggerHaptic(5);
    soundEngine.unlock();
    soundEngine.playToggleSwitch(next);
    if (next && !isGlobalMuted) {
      soundEngine.playClockTick(false, elapsed.totalSeconds);
    }
  };

  return (
    <motion.aside
      aria-label={copy.serverTimerKicker}
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="flex items-center gap-3.5"
    >
      <SwissSecondsDial seconds={elapsed.seconds} />

      <div className="min-w-0 pb-1">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate font-mono text-[9.5px] tracking-[0.14em] text-neutral-600 uppercase dark:text-neutral-400 sm:tracking-[0.16em]">
            {copy.serverFoundedPrefix} {foundedFormatted}
          </span>

          <PhysicalButton
            onClick={handleToggleTick}
            magneticStrength={1.5}
            tiltStrength={6}
            hapticMs={5}
            soundMode="none"
            aria-pressed={tickEnabled && !isGlobalMuted}
            aria-label={tickEnabled && !isGlobalMuted ? copy.timerSoundOn : copy.timerSoundOff}
            title={tickEnabled && !isGlobalMuted ? copy.timerSoundOn : copy.timerSoundOff}
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-neutral-500 transition-colors hover:bg-black/5 hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-white dark:focus-visible:outline-white sm:h-7 sm:w-7"
          >
            {tickEnabled && !isGlobalMuted ? (
              <Volume2 className="relative z-10 h-3.5 w-3.5 sm:h-3 sm:w-3" />
            ) : (
              <VolumeX className="relative z-10 h-3.5 w-3.5 opacity-50 sm:h-3 sm:w-3" />
            )}
          </PhysicalButton>
        </div>

        <div dir="ltr" className="mt-0.5 flex items-baseline gap-1.5 sm:gap-2">
          <OdometerUnit
            value={elapsed.days}
            suffix="d"
            padLength={Math.max(2, String(elapsed.days).length)}
          />
          <span aria-hidden="true" className="font-mono text-[10px] text-neutral-400 dark:text-neutral-600">
            ·
          </span>
          <OdometerUnit value={elapsed.hours} suffix="h" />
          <span aria-hidden="true" className="font-mono text-[10px] text-neutral-400 dark:text-neutral-600">
            ·
          </span>
          <OdometerUnit value={elapsed.minutes} suffix="m" />
          <span aria-hidden="true" className="font-mono text-[10px] text-neutral-400 dark:text-neutral-600">
            ·
          </span>
          <OdometerUnit value={elapsed.seconds} suffix="s" />
        </div>

        <div
          aria-hidden="true"
          className="mt-1.5 h-px w-full bg-gradient-to-r from-neutral-400/55 via-neutral-400/20 to-transparent dark:from-neutral-600/65 dark:via-neutral-700/25 dark:to-transparent"
        />
      </div>
    </motion.aside>
  );
}
