import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import { ArrowUp, ArrowUpRight, Check, ChevronDown, Copy, RefreshCw, Search, X } from 'lucide-react';
import { getCopy, type Language } from '../i18n';
import type { SyndicateMember } from '../types/roster';
import { soundEngine } from '../utils/soundEngine';
import { PhysicalButton, PhysicalLink, triggerHaptic } from './PhysicalControl';
import fedoraSeal from '../assets/images/mafia_fedora_seal_1796937278161.jpg';

interface ScrollArtifactProps {
  lang: Language;
  isOpen: boolean;
  isLoading: boolean;
  isRefreshing?: boolean;
  hasError?: boolean;
  syncedAt?: string | null;
  members: SyndicateMember[];
  inviteMemberCount?: number | null;
  inviteOnlineCount?: number | null;
  onOpen: () => void;
  onClose: () => void;
  onRefresh?: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

function formatYear(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return String(date.getFullYear());
}

function formatFullDate(iso: string | null, lang: Language): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function formatSyncTime(iso: string | null | undefined, lang: Language): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const copy = getCopy(lang);
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60_000);
  if (diffMins < 1) return copy.syncedJustNow;
  if (diffMins < 60) return copy.syncedMinutesAgo(diffMins);
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return copy.syncedHoursAgo(diffHours);
  return copy.syncedDateLabel(
    date.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', {
      month: 'short',
      day: 'numeric',
    }),
  );
}

function ScrollFinial({ side }: { side: 'left' | 'right' }) {
  const isLeft = side === 'left';
  return (
    <motion.div
      aria-hidden="true"
      className="flex shrink-0 items-center"
      whileHover={{ scaleY: 1.06 }}
      transition={{ type: 'spring', stiffness: 400, damping: 24 }}
    >
      {isLeft && (
        <div className="h-5 w-2.5 rounded-l-full border border-neutral-700 bg-gradient-to-b from-neutral-400 via-neutral-900 to-black shadow-inner dark:border-neutral-600 sm:h-6 sm:w-3" />
      )}
      <div
        className={`relative h-8 w-4 border border-neutral-700 bg-gradient-to-b from-neutral-600 via-neutral-950 to-black shadow-md dark:border-neutral-600 sm:h-10 sm:w-5 ${
          isLeft ? 'rounded-l-sm border-r-neutral-500' : 'rounded-r-sm border-l-neutral-500'
        }`}
      >
        <span className="absolute inset-y-1 left-1/2 w-px -translate-x-1/2 bg-white/15" />
      </div>
      <div className="h-9 w-2 border-y border-neutral-500 bg-gradient-to-b from-neutral-200 via-white to-neutral-500 dark:border-neutral-600 dark:from-neutral-500 dark:via-neutral-200 dark:to-neutral-800 sm:h-11" />
      {!isLeft && (
        <div className="h-5 w-2.5 rounded-r-full border border-neutral-700 bg-gradient-to-b from-neutral-400 via-neutral-900 to-black shadow-inner dark:border-neutral-600 sm:h-6 sm:w-3" />
      )}
    </motion.div>
  );
}

function MemberAvatar({ member }: { member: SyndicateMember }) {
  const [failed, setFailed] = useState(false);

  if (member.avatarUrl && !failed) {
    return (
      <div className="relative shrink-0 rounded-full border border-neutral-300 p-0.5 transition-all duration-200 group-hover:scale-105 group-hover:border-neutral-950 group-active:scale-95 dark:border-neutral-700 dark:group-hover:border-white">
        <img
          src={member.avatarUrl}
          alt={member.displayName}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-14 w-14 rounded-full object-cover grayscale contrast-125 transition-all duration-200 group-hover:contrast-150"
        />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-neutral-900 bg-neutral-950 font-display text-lg font-semibold tracking-wider text-white ring-1 ring-neutral-300 ring-offset-2 ring-offset-white transition-transform duration-200 group-hover:scale-105 group-active:scale-95 dark:border-neutral-300 dark:bg-white dark:text-neutral-950 dark:ring-neutral-700 dark:ring-offset-[#101012]"
    >
      {getInitials(member.displayName)}
    </div>
  );
}

interface RosterMemberRowProps {
  member: SyndicateMember;
  index: number;
  rankNumber: number;
  isLeader: boolean;
  isOpen: boolean;
  isRtl: boolean;
  isCopied: boolean;
  isExpanded: boolean;
  sinceText: string;
  fullJoinedDate: string;
  joinedDateLabel: string;
  ranksLabel: string;
  copiedLabel: string;
  copyUsernameHint: string;
  expandDetailsLabel: string;
  collapseDetailsLabel: string;
  onCopy: (member: SyndicateMember) => void;
  onToggleExpand: (memberId: string) => void;
}

function RosterMemberRow({
  member,
  index,
  rankNumber,
  isLeader,
  isOpen,
  isRtl,
  isCopied,
  isExpanded,
  sinceText,
  fullJoinedDate,
  joinedDateLabel,
  ranksLabel,
  copiedLabel,
  copyUsernameHint,
  expandDetailsLabel,
  collapseDetailsLabel,
  onCopy,
  onToggleExpand,
}: RosterMemberRowProps) {
  const rowRef = useRef<HTMLButtonElement | null>(null);
  const pointerX = useMotionValue(50);
  const pointerY = useMotionValue(50);
  const [ripple, setRipple] = useState<{ id: number; x: number; y: number } | null>(null);

  const hasDossierDetails =
    member.roles.length > 1 || Boolean(member.bio) || Boolean(fullJoinedDate);

  const spotlight = useMotionTemplate`radial-gradient(280px circle at ${pointerX}% ${pointerY}%, rgba(128,128,128,0.12), transparent 72%)`;

  const updatePointer = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const rect = rowRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const xPct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    pointerX.set(xPct);
    pointerY.set(yPct);
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    soundEngine.playTapDetent();
    updatePointer(e);
    const rect = rowRef.current?.getBoundingClientRect();
    if (rect) {
      setRipple({
        id: Date.now(),
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      });
    }
  };

  return (
    <motion.li
      initial={false}
      animate={
        isOpen
          ? {
              opacity: 1,
              y: 0,
              transition: {
                duration: 0.52,
                delay: Math.min(0.56 + index * 0.06, 1.45),
                ease: [0.22, 1, 0.36, 1],
              },
            }
          : { opacity: 0, y: 10, transition: { duration: 0.2 } }
      }
      className={isLeader ? 'border-b border-neutral-300 dark:border-neutral-700' : ''}
    >
      <div className="flex items-center gap-1">
        <motion.button
          ref={rowRef}
          type="button"
          onClick={() => onCopy(member)}
          onPointerEnter={(e) => {
            if (e.pointerType === 'mouse') {
              soundEngine.playHoverTick();
            }
          }}
          onPointerMove={updatePointer}
          onPointerDown={handlePointerDown}
          whileHover={{ x: isRtl ? -4 : 4 }}
          whileTap={{ scale: 0.985 }}
          transition={{ type: 'spring', stiffness: 420, damping: 30 }}
          title={copyUsernameHint}
          aria-label={`${member.displayName} (@${member.username}) — ${copyUsernameHint}`}
          className="group relative -ms-3 flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-4 overflow-hidden rounded-sm px-3 py-5 text-start transition-colors duration-150 hover:bg-neutral-950/[0.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:hover:bg-white/[0.035] dark:focus-visible:outline-white"
        >
          <motion.span
            aria-hidden="true"
            style={{ backgroundImage: spotlight }}
            className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-active:opacity-100"
          />

          {ripple && (
            <motion.span
              key={ripple.id}
              aria-hidden="true"
              initial={{ scale: 0, opacity: 0.25 }}
              animate={{ scale: 3.2, opacity: 0 }}
              transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              onAnimationComplete={() => setRipple(null)}
              style={{ left: ripple.x, top: ripple.y }}
              className="pointer-events-none absolute h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full bg-neutral-950/15 dark:bg-white/20"
            />
          )}

          <div className="relative z-10 flex min-w-0 items-center gap-4 sm:gap-5">
            <span className="hidden w-8 shrink-0 border-e border-neutral-200 pe-3 font-mono text-xs text-neutral-500 tabular-nums transition-colors duration-150 group-hover:text-neutral-950 dark:border-neutral-800 dark:text-neutral-500 dark:group-hover:text-neutral-200 sm:inline-block">
              {String(rankNumber).padStart(2, '0')}
            </span>
            <MemberAvatar member={member} />
            <div className="min-w-0">
              <h2
                dir="auto"
                className={`truncate font-display font-semibold text-neutral-950 text-balance dark:text-white ${
                  isLeader ? 'text-[28px] sm:text-[32px]' : 'text-2xl sm:text-[26px]'
                }`}
              >
                {member.displayName}
              </h2>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-neutral-600 dark:text-neutral-400">
                <span
                  dir="auto"
                  className="font-medium tracking-wider text-neutral-900 uppercase dark:text-neutral-200"
                >
                  {member.primaryRole}
                </span>
                {member.roles.length > 1 && (
                  <>
                    <span aria-hidden="true" className="text-neutral-400 dark:text-neutral-600">
                      ·
                    </span>
                    <span
                      dir="auto"
                      className="truncate max-w-[16ch] text-neutral-600 dark:text-neutral-400"
                    >
                      {member.roles[1]}
                      {member.roles.length > 2 ? ` +${member.roles.length - 2}` : ''}
                    </span>
                  </>
                )}
                <span aria-hidden="true" className="text-neutral-400 dark:text-neutral-600">
                  ·
                </span>
                <span
                  dir="ltr"
                  className="font-mono text-neutral-600 transition-colors group-hover:text-neutral-950 dark:text-neutral-400 dark:group-hover:text-neutral-200"
                >
                  @{member.username}
                </span>
              </p>
              {member.bio && !isExpanded && (
                <p
                  dir="auto"
                  className="mt-1 line-clamp-1 font-display text-sm italic text-neutral-600 dark:text-neutral-400"
                >
                  {member.bio}
                </p>
              )}
            </div>
          </div>

          <div className="relative z-10 flex shrink-0 items-center gap-3">
            <AnimatePresence mode="wait" initial={false}>
              {isCopied ? (
                <motion.span
                  key="copied"
                  initial={{ opacity: 0, scale: 0.88, y: 4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.9, y: -4 }}
                  transition={{ type: 'spring', stiffness: 460, damping: 24 }}
                  className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-neutral-950 dark:text-white"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>{copiedLabel}</span>
                </motion.span>
              ) : (
                <motion.span
                  key="meta"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.15 }}
                  className="inline-flex items-center gap-2.5"
                >
                  {sinceText && (
                    <span className="font-mono text-xs text-neutral-600 tabular-nums dark:text-neutral-400">
                      {sinceText}
                    </span>
                  )}
                  <Copy
                    aria-hidden="true"
                    className="h-3.5 w-3.5 text-neutral-500 opacity-0 transition-all duration-150 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:opacity-100 dark:text-neutral-400"
                  />
                </motion.span>
              )}
            </AnimatePresence>
          </div>
        </motion.button>

        {hasDossierDetails && (
          <button
            type="button"
            onClick={() => onToggleExpand(member.id)}
            aria-expanded={isExpanded}
            aria-label={isExpanded ? collapseDetailsLabel : expandDetailsLabel}
            title={isExpanded ? collapseDetailsLabel : expandDetailsLabel}
            className="-me-2 inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-sm text-neutral-500 transition-colors hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:text-neutral-400 dark:hover:text-white dark:focus-visible:outline-white"
          >
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}
            />
          </button>
        )}
      </div>

      <AnimatePresence initial={false}>
        {isExpanded && hasDossierDetails && (
          <motion.div
            key="dossier"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="ms-0 border-t border-neutral-200/70 pt-3 pb-4 text-xs text-neutral-600 dark:border-neutral-800/70 dark:text-neutral-400 sm:ms-12">
              {member.bio && (
                <p
                  dir="auto"
                  className="mb-2.5 max-w-2xl font-display text-base leading-relaxed italic text-neutral-800 dark:text-neutral-200"
                >
                  {member.bio}
                </p>
              )}
              <dl className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
                {fullJoinedDate && (
                  <div className="flex items-baseline gap-2">
                    <dt className="font-mono text-[11px] tracking-wider text-neutral-500 uppercase dark:text-neutral-500">
                      {joinedDateLabel}
                    </dt>
                    <dd className="font-mono tabular-nums text-neutral-800 dark:text-neutral-200">
                      {fullJoinedDate}
                    </dd>
                  </div>
                )}
                {member.roles.length > 0 && (
                  <div className="flex flex-wrap items-baseline gap-2">
                    <dt className="font-mono text-[11px] tracking-wider text-neutral-500 uppercase dark:text-neutral-500">
                      {ranksLabel}
                    </dt>
                    <dd dir="auto" className="text-neutral-800 dark:text-neutral-200">
                      {member.roles.join(' · ')}
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.li>
  );
}

export function ScrollArtifact({
  lang,
  isOpen,
  isLoading,
  isRefreshing = false,
  hasError = false,
  syncedAt = null,
  members,
  inviteMemberCount,
  inviteOnlineCount,
  onOpen,
  onClose,
  onRefresh,
}: ScrollArtifactProps) {
  const copy = getCopy(lang);
  const isRtl = lang === 'ar';
  const prefersReducedMotion = useReducedMotion();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [timeTick, setTimeTick] = useState(0);
  const [isPressed, setIsPressed] = useState(false);
  const [isPullReady, setIsPullReady] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRole, setSelectedRole] = useState<string>('ALL');
  const copyTimerRef = useRef<number | null>(null);
  const inviteCopyTimerRef = useRef<number | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const dragOriginY = useRef<number | null>(null);
  const dragDidMove = useRef(false);
  const lastPullStep = useRef(0);
  const pullReadyRef = useRef(false);
  const { scrollYProgress } = useScroll();
  const smoothReadProgress = useSpring(scrollYProgress, { stiffness: 260, damping: 30, restDelta: 0.001 });

  const rawPointerX = useMotionValue(0);
  const rawPointerY = useMotionValue(0);
  const rawGyroX = useMotionValue(0);
  const rawGyroY = useMotionValue(0);
  const rawGyroRoll = useMotionValue(0);
  const rawInertiaX = useMotionValue(0);
  const rawInertiaY = useMotionValue(0);
  const rawPullY = useMotionValue(0);
  const closedFactorTarget = useMotionValue(isOpen ? 0 : 1);

  useEffect(() => {
    closedFactorTarget.set(isOpen ? 0 : 1);
    if (!isOpen) {
      setSearchQuery('');
      setSelectedRole('ALL');
      setExpandedId(null);
      setShowBackToTop(false);
    }
  }, [isOpen, closedFactorTarget]);

  useEffect(() => {
    if (!isOpen) return;
    const id = window.setInterval(() => setTimeTick((n) => n + 1), 30_000);
    const onScroll = () => {
      setShowBackToTop(window.scrollY > 420);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.clearInterval(id);
      window.removeEventListener('scroll', onScroll);
    };
  }, [isOpen]);

  const springConfig = { stiffness: 150, damping: 22, mass: 0.85 };
  const gyroSpringConfig = { stiffness: 120, damping: 18, mass: 0.8 };
  const inertiaSpringConfig = { stiffness: 110, damping: 14, mass: 1.05 };

  const smoothPointerX = useSpring(rawPointerX, springConfig);
  const smoothPointerY = useSpring(rawPointerY, springConfig);
  const smoothGyroX = useSpring(rawGyroX, gyroSpringConfig);
  const smoothGyroY = useSpring(rawGyroY, gyroSpringConfig);
  const smoothGyroRoll = useSpring(rawGyroRoll, gyroSpringConfig);
  const smoothInertiaX = useSpring(rawInertiaX, inertiaSpringConfig);
  const smoothInertiaY = useSpring(rawInertiaY, inertiaSpringConfig);

  const smoothX = useTransform([smoothPointerX, smoothGyroX, smoothInertiaX], ([px, gx, ix]) =>
    Math.max(-1.45, Math.min(1.45, (px as number) + (gx as number) + (ix as number))),
  );
  const smoothY = useTransform([smoothPointerY, smoothGyroY, smoothInertiaY], ([py, gy, iy]) =>
    Math.max(-1.45, Math.min(1.45, (py as number) + (gy as number) + (iy as number))),
  );

  const smoothPullY = useSpring(rawPullY, { stiffness: 280, damping: 26, mass: 0.7 });
  const closedFactor = useSpring(closedFactorTarget, { stiffness: 105, damping: 22 });

  const rotateY = useTransform([smoothX, closedFactor], ([v, c]) =>
    prefersReducedMotion ? 0 : (v as number) * (2.6 + (c as number) * 10.4),
  );
  const rotateX = useTransform([smoothY, closedFactor], ([v, c]) =>
    prefersReducedMotion ? 0 : -(v as number) * (2.0 + (c as number) * 8.0),
  );
  const rollZ = useTransform([smoothGyroRoll, closedFactor], ([r, c]) =>
    prefersReducedMotion ? 0 : (r as number) * (0.7 + (c as number) * 2.2),
  );
  const floatX = useTransform([smoothX, closedFactor], ([v, c]) =>
    prefersReducedMotion ? 0 : (v as number) * (6 + (c as number) * 16),
  );
  const floatY = useTransform([smoothY, closedFactor], ([v, c]) =>
    prefersReducedMotion ? 0 : (v as number) * (5 + (c as number) * 13),
  );
  const captionX = useTransform(smoothX, (v) => (prefersReducedMotion ? 0 : v * 8));
  const sealPullY = useTransform(smoothPullY, (p) => Math.max(-6, p * 0.35));
  const captionPullY = useTransform(smoothPullY, (p) => Math.max(0, p * 0.45));

  const outerFrameX = useTransform(smoothX, (v) => (prefersReducedMotion ? 0 : -v * 7));
  const outerFrameY = useTransform(smoothY, (v) => (prefersReducedMotion ? 0 : -v * 7));
  const innerFrameX = useTransform(smoothX, (v) => (prefersReducedMotion ? 0 : -v * 14));
  const innerFrameY = useTransform(smoothY, (v) => (prefersReducedMotion ? 0 : -v * 14));

  const ribbonTilt = useTransform(smoothX, (v) => (prefersReducedMotion ? 0 : -v * 6));
  const sheenPercent = useTransform(smoothX, [-1.4, 1.4], [12, 88]);
  const sealSheenX = useTransform(smoothX, [-1.4, 1.4], [18, 82]);
  const sealSheenY = useTransform(smoothY, [-1.4, 1.4], [18, 82]);
  const rodSheenBg = useMotionTemplate`linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.28) ${sheenPercent}%, transparent 100%)`;
  const sealSheenBg = useMotionTemplate`radial-gradient(circle at ${sealSheenX}% ${sealSheenY}%, rgba(255,255,255,0.28), transparent 62%)`;

  const closedCoreHeight = useTransform([smoothPullY, closedFactor], ([p, c]) =>
    (c as number) * (22 + Math.max(0, Math.min(48, (p as number) * 0.55))),
  );

  const shadowOffsetX = useTransform(smoothX, (v) => (prefersReducedMotion ? 0 : -v * 20));
  const shadowOffsetY = useTransform(smoothY, (v) => (prefersReducedMotion ? 18 : 22 - v * 14));
  const dynamicShadow = useMotionTemplate`${shadowOffsetX}px ${shadowOffsetY}px 44px rgba(0,0,0,0.26)`;

  useEffect(() => {
    if (prefersReducedMotion || typeof window === 'undefined') return;

    interface DeviceEventPermissionApi {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    }

    let baselineBeta: number | null = null;
    let baselineGamma: number | null = null;
    let lastGravX: number | null = null;
    let lastGravY: number | null = null;
    let inertiaResetTimer: number | null = null;
    let sensorsAttached = false;

    const handleOrientation = (event: DeviceOrientationEvent) => {
      if (event.gamma == null || event.beta == null) return;
      if (baselineBeta === null) baselineBeta = event.beta;
      if (baselineGamma === null) baselineGamma = event.gamma;

      baselineBeta = baselineBeta * 0.992 + event.beta * 0.008;
      baselineGamma = baselineGamma * 0.992 + event.gamma * 0.008;

      const deltaGamma = Math.max(-22, Math.min(22, event.gamma - baselineGamma));
      const deltaBeta = Math.max(-22, Math.min(22, event.beta - baselineBeta));

      const normX = Math.max(-1.25, Math.min(1.25, deltaGamma / 16));
      const normY = Math.max(-1.25, Math.min(1.25, deltaBeta / 16));

      rawGyroX.set(normX);
      rawGyroY.set(normY);
      rawGyroRoll.set(Math.max(-1, Math.min(1, deltaGamma / 20)));
    };

    const handleMotion = (event: DeviceMotionEvent) => {
      let ax = event.acceleration?.x ?? null;
      let ay = event.acceleration?.y ?? null;

      if ((ax == null || ay == null) && event.accelerationIncludingGravity) {
        const gx = event.accelerationIncludingGravity.x;
        const gy = event.accelerationIncludingGravity.y;
        if (gx != null && gy != null) {
          if (lastGravX === null) lastGravX = gx;
          if (lastGravY === null) lastGravY = gy;
          ax = gx - lastGravX;
          ay = gy - lastGravY;
          lastGravX = gx * 0.25 + lastGravX * 0.75;
          lastGravY = gy * 0.25 + lastGravY * 0.75;
        }
      }

      if (ax == null || ay == null) return;
      if (Math.abs(ax) < 0.12 && Math.abs(ay) < 0.12) return;

      const impulseX = Math.max(-0.9, Math.min(0.9, -ax * 0.18));
      const impulseY = Math.max(-0.9, Math.min(0.9, ay * 0.18));

      rawInertiaX.set(impulseX);
      rawInertiaY.set(impulseY);

      if (inertiaResetTimer !== null) {
        window.clearTimeout(inertiaResetTimer);
      }
      inertiaResetTimer = window.setTimeout(() => {
        rawInertiaX.set(0);
        rawInertiaY.set(0);
      }, 140);
    };

    const attachSensors = () => {
      if (sensorsAttached) return;
      sensorsAttached = true;
      window.addEventListener('deviceorientation', handleOrientation, { passive: true });
      window.addEventListener('devicemotion', handleMotion, { passive: true });
    };

    const orientationApi = window.DeviceOrientationEvent as unknown as
      | DeviceEventPermissionApi
      | undefined;
    const motionApi = window.DeviceMotionEvent as unknown as
      | DeviceEventPermissionApi
      | undefined;

    const needsIosPermission =
      typeof orientationApi?.requestPermission === 'function' ||
      typeof motionApi?.requestPermission === 'function';

    const requestOnFirstGesture = async () => {
      try {
        const results = await Promise.allSettled([
          orientationApi?.requestPermission ? orientationApi.requestPermission() : Promise.resolve('granted'),
          motionApi?.requestPermission ? motionApi.requestPermission() : Promise.resolve('granted'),
        ]);
        const anyGranted = results.some(
          (r) => r.status === 'fulfilled' && r.value === 'granted',
        );
        if (anyGranted) {
          attachSensors();
        }
      } catch {
      }
    };

    if (!needsIosPermission) {
      attachSensors();
    } else {
      window.addEventListener('touchend', requestOnFirstGesture, { once: true, passive: true });
      window.addEventListener('click', requestOnFirstGesture, { once: true, passive: true });
    }

    return () => {
      if (inertiaResetTimer !== null) {
        window.clearTimeout(inertiaResetTimer);
      }
      window.removeEventListener('touchend', requestOnFirstGesture);
      window.removeEventListener('click', requestOnFirstGesture);
      window.removeEventListener('deviceorientation', handleOrientation);
      window.removeEventListener('devicemotion', handleMotion);
    };
  }, [prefersReducedMotion, rawGyroX, rawGyroY, rawGyroRoll, rawInertiaX, rawInertiaY]);

  // Continuous physical motion sound synced to pointer, gyroscope, and phone inertia velocity
  useEffect(() => {
    if (prefersReducedMotion || typeof window === 'undefined') return;

    const unlockAudio = () => {
      soundEngine.unlock();
    };

    window.addEventListener('pointerdown', unlockAudio, { once: true, passive: true });
    window.addEventListener('touchstart', unlockAudio, { once: true, passive: true });
    window.addEventListener('keydown', unlockAudio, { once: true, passive: true });

    let prevX = smoothX.get();
    let prevY = smoothY.get();
    let rafId: number | null = null;

    const flushMotion = () => {
      rafId = null;
      const curX = smoothX.get();
      const curY = smoothY.get();
      const speed = Math.hypot(curX - prevX, curY - prevY);
      prevX = curX;
      prevY = curY;
      if (speed > 0.0035) {
        soundEngine.updatePhysicalMotion(speed, curX);
      }
    };

    const scheduleFlush = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(flushMotion);
      }
    };

    const unsubX = smoothX.on('change', scheduleFlush);
    const unsubY = smoothY.on('change', scheduleFlush);

    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('touchstart', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      unsubX();
      unsubY();
    };
  }, [prefersReducedMotion, smoothX, smoothY]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      if (inviteCopyTimerRef.current !== null) {
        window.clearTimeout(inviteCopyTimerRef.current);
      }
    };
  }, []);

  const handleStagePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion) return;
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;

    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    rawPointerX.set(Math.max(-1, Math.min(1, nx)));
    rawPointerY.set(Math.max(-1, Math.min(1, ny)));
  };

  const handleStagePointerLeave = () => {
    rawPointerX.set(0);
    rawPointerY.set(0);
    setIsPressed(false);
  };

  const handleStagePointerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    setIsPressed(false);
    if (e.pointerType !== 'mouse') {
      rawPointerX.set(0);
      rawPointerY.set(0);
    }
  };

  const handlePullPointerDown = (e: ReactPointerEvent<HTMLElement>) => {
    dragOriginY.current = e.clientY;
    dragDidMove.current = false;
    lastPullStep.current = 0;
    pullReadyRef.current = false;
    setIsPullReady(false);
    setIsPressed(true);
    triggerHaptic(5);
    soundEngine.playTapDetent();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
    }
  };

  const handlePullPointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    if (dragOriginY.current === null) return;
    const delta = e.clientY - dragOriginY.current;
    if (Math.abs(delta) > 7) {
      dragDidMove.current = true;
    }
    const step = Math.trunc(delta / 16);
    if (step !== lastPullStep.current && Math.abs(delta) > 10) {
      lastPullStep.current = step;
      soundEngine.playPullTick(Math.min(1, Math.abs(delta) / 56));
    }
    const thresholdReached = !isOpen ? delta >= 44 : delta <= -44;
    if (thresholdReached !== pullReadyRef.current) {
      pullReadyRef.current = thresholdReached;
      setIsPullReady(thresholdReached);
      if (thresholdReached) {
        triggerHaptic(8);
        soundEngine.playThresholdSnap();
      }
    }
    if (!isOpen) {
      rawPullY.set(Math.max(-12, Math.min(90, delta * 0.65)));
    } else {
      rawPullY.set(Math.max(-90, Math.min(14, delta * 0.55)));
    }
  };

  const handlePullPointerUp = (e: ReactPointerEvent<HTMLElement>) => {
    if (dragOriginY.current === null) return;
    const delta = e.clientY - dragOriginY.current;
    dragOriginY.current = null;
    pullReadyRef.current = false;
    setIsPullReady(false);
    setIsPressed(false);
    rawPullY.set(0);

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
    }

    if (!isOpen && delta >= 44) {
      onOpen();
    } else if (isOpen && delta <= -44) {
      onClose();
    }
  };

  const handleRodClick = () => {
    if (dragDidMove.current) {
      dragDidMove.current = false;
      return;
    }
    if (isOpen) {
      onClose();
    } else {
      onOpen();
    }
  };

  const handleCopyUsername = async (member: SyndicateMember) => {
    const username = member.username;
    let copied = false;

    try {
      await navigator.clipboard.writeText(username);
      copied = true;
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = username;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        copied = document.execCommand('copy');
      } finally {
        document.body.removeChild(textarea);
      }
    }

    if (copied) {
      triggerHaptic(10);
      soundEngine.playCopyChime();
      setCopiedId(member.id);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedId(null);
      }, 1600);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable;

      if ((e.key === '/' && !isTyping) || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) {
        if (searchInputRef.current) {
          e.preventDefault();
          soundEngine.playTapDetent();
          searchInputRef.current.focus();
          searchInputRef.current.select();
        }
        return;
      }

      if (e.key === 'Escape') {
        if (searchQuery && document.activeElement === searchInputRef.current) {
          e.preventDefault();
          soundEngine.playTapDetent();
          setSearchQuery('');
          return;
        }
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, searchQuery]);

  const distinctRoles = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const m of members) {
      const role = m.primaryRole?.trim();
      if (role && !seen.has(role)) {
        seen.add(role);
        list.push(role);
      }
    }
    return list.slice(0, 6);
  }, [members]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return members.filter((m) => {
      if (selectedRole !== 'ALL' && m.primaryRole !== selectedRole) {
        return false;
      }
      if (!q) return true;
      return (
        m.displayName.toLowerCase().includes(q) ||
        m.username.toLowerCase().includes(q) ||
        m.primaryRole.toLowerCase().includes(q) ||
        m.roles.some((r) => r.toLowerCase().includes(q))
      );
    });
  }, [members, searchQuery, selectedRole]);

  const syncLabel = useMemo(() => {
    void timeTick;
    return formatSyncTime(syncedAt, lang);
  }, [syncedAt, lang, timeTick]);

  const handleToggleExpand = (memberId: string) => {
    const opening = expandedId !== memberId;
    soundEngine.playDossierFold(opening);
    triggerHaptic(5);
    setExpandedId(opening ? memberId : null);
  };

  const handleCopyInvite = async () => {
    const url = 'https://discord.gg/zFkbjJKj4';
    let ok = false;
    try {
      await navigator.clipboard.writeText(url);
      ok = true;
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = url;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        ok = document.execCommand('copy');
      } finally {
        document.body.removeChild(textarea);
      }
    }
    if (ok) {
      triggerHaptic(8);
      soundEngine.playCopyChime();
      setCopiedInvite(true);
      if (inviteCopyTimerRef.current !== null) {
        window.clearTimeout(inviteCopyTimerRef.current);
      }
      inviteCopyTimerRef.current = window.setTimeout(() => {
        setCopiedInvite(false);
      }, 1600);
    }
  };

  const headerCountText =
    members.length > 0
      ? copy.membersLabel(members.length, inviteOnlineCount)
      : inviteMemberCount != null
        ? copy.serverMembersBadge(inviteMemberCount, inviteOnlineCount ?? null)
        : copy.membersLabel(0);

  return (
    <div
      ref={stageRef}
      onPointerMove={handleStagePointerMove}
      onPointerLeave={handleStagePointerLeave}
      onPointerUp={handleStagePointerEnd}
      onPointerCancel={handleStagePointerEnd}
      className="perspective-stage relative flex min-h-screen w-full flex-col items-center justify-center px-4 pt-20 pb-16 sm:px-6"
    >
      {isOpen && filteredMembers.length > 4 && !prefersReducedMotion && (
        <motion.div
          aria-hidden="true"
          style={{ scaleX: smoothReadProgress }}
          className="pointer-events-none fixed top-0 right-0 left-0 z-50 h-[2px] origin-left bg-neutral-950/75 dark:bg-white/75"
        />
      )}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        style={{ x: outerFrameX, y: outerFrameY }}
        className="pointer-events-none fixed inset-5 border border-black/[0.06] dark:border-white/[0.06] sm:inset-10"
      />
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.99 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.85, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
        style={{ x: innerFrameX, y: innerFrameY }}
        className="pointer-events-none fixed inset-7 border border-black/[0.03] dark:border-white/[0.03] sm:inset-12"
      />

      <AnimatePresence initial={false}>
        {!isOpen && (
          <motion.span
            key="closed-kicker"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.36, delay: 0.25 } }}
            exit={{ opacity: 0, y: -10, transition: { duration: 0.16 } }}
            style={{ x: captionX }}
            className="mb-8 text-xs font-medium tracking-[0.26em] text-neutral-600 uppercase dark:text-neutral-400"
          >
            {copy.subtitle}
          </motion.span>
        )}
      </AnimatePresence>

      <motion.div
        initial={{ opacity: 0, y: 22, scale: 0.96 }}
        animate={{
          opacity: 1,
          y: 0,
          scale: isPressed ? 0.988 : 1,
          maxWidth: isOpen ? 896 : 576,
        }}
        transition={{
          opacity: { duration: 0.55, ease: [0.16, 1, 0.3, 1] },
          y: { duration: 0.6, ease: [0.16, 1, 0.3, 1] },
          scale: { type: 'spring', stiffness: 360, damping: 24 },
          maxWidth: { duration: 1.05, ease: [0.22, 1, 0.36, 1] },
        }}
        style={{
          rotateX,
          rotateY,
          rotateZ: rollZ,
          x: floatX,
          y: floatY,
          boxShadow: isOpen ? undefined : dynamicShadow,
        }}
        className="preserve-3d relative w-full will-change-transform"
      >
        <motion.button
          type="button"
          onClick={handleRodClick}
          onPointerDown={handlePullPointerDown}
          onPointerMove={handlePullPointerMove}
          onPointerUp={handlePullPointerUp}
          onPointerCancel={handlePullPointerUp}
          whileHover={{ scale: 1.008 }}
          whileTap={{ scale: 0.992 }}
          transition={{ type: 'spring', stiffness: 400, damping: 26 }}
          aria-label={isOpen ? copy.clickToCloseHint : copy.clickToOpen}
          title={isOpen ? copy.clickToCloseHint : copy.clickToOpen}
          style={{ touchAction: 'none' }}
          className="group relative z-20 flex w-full cursor-pointer items-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-neutral-950 dark:focus-visible:outline-white"
        >
          <ScrollFinial side="left" />
          <div className="scroll-rod-top relative h-10 flex-1 overflow-hidden border-y border-neutral-400 shadow-[0_8px_22px_rgba(0,0,0,0.18)] transition-all duration-200 group-hover:brightness-105 dark:border-neutral-700 dark:shadow-[0_10px_28px_rgba(0,0,0,0.8)] sm:h-11">
            <motion.span
              aria-hidden="true"
              initial={false}
              animate={{
                y: isOpen ? ['-120%', '120%'] : ['120%', '-120%'],
                opacity: [0, 0.45, 0],
              }}
              transition={{ duration: 1.15, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-none absolute inset-x-0 h-3 bg-gradient-to-b from-transparent via-white/50 to-transparent dark:via-white/25"
            />
            <motion.span
              aria-hidden="true"
              style={{ backgroundImage: rodSheenBg }}
              className="pointer-events-none absolute inset-0 opacity-75"
            />
          </div>
          <ScrollFinial side="right" />
        </motion.button>

        <AnimatePresence>
          {!isOpen && (
            <motion.button
              key="wax-seal-clasp"
              type="button"
              onClick={handleRodClick}
              onPointerDown={handlePullPointerDown}
              onPointerMove={handlePullPointerMove}
              onPointerUp={handlePullPointerUp}
              onPointerCancel={handlePullPointerUp}
              aria-label={copy.clickToOpen}
              initial={{ opacity: 0, scale: 0.84 }}
              animate={{
                opacity: 1,
                scale: 1,
                rotateZ: 0,
                transition: { duration: 0.48, delay: 0.58, ease: [0.22, 1, 0.36, 1] },
              }}
              exit={{
                opacity: 0,
                scale: 1.18,
                rotateZ: -6,
                transition: { duration: 0.36, ease: [0.22, 1, 0.36, 1] },
              }}
              whileHover={{ scale: 1.07 }}
              whileTap={{ scale: 0.93 }}
              transition={{ type: 'spring', stiffness: 360, damping: 22 }}
              style={{
                y: sealPullY,
                touchAction: 'none',
              }}
              className="group absolute top-1/2 left-1/2 z-30 flex -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            >
              <motion.div
                aria-hidden="true"
                style={{ rotateZ: ribbonTilt }}
                className="absolute h-28 w-14 origin-top border-x border-white/15 bg-gradient-to-r from-neutral-950 via-neutral-800 to-neutral-950 shadow-[0_0_26px_rgba(0,0,0,0.55)] [clip-path:polygon(0%_0%,100%_0%,100%_94%,50%_87%,0%_94%)] sm:h-32 sm:w-16"
              />
              <div className="relative overflow-hidden rounded-full border border-neutral-800 bg-black p-1 shadow-[0_14px_34px_rgba(0,0,0,0.5)] ring-1 ring-white/25 transition-all duration-200 group-hover:ring-white/70 dark:border-neutral-500 dark:shadow-[0_14px_42px_rgba(0,0,0,0.92)]">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-1.5 z-10 rounded-full border border-white/20"
                />
                <img
                  src={fedoraSeal}
                  alt={copy.title}
                  referrerPolicy="no-referrer"
                  className="h-20 w-20 rounded-full object-cover grayscale contrast-125 transition-transform duration-200 group-hover:scale-105 sm:h-24 sm:w-24"
                />
                <motion.span
                  aria-hidden="true"
                  style={{ backgroundImage: sealSheenBg }}
                  className="pointer-events-none absolute inset-0 rounded-full"
                />
              </div>
            </motion.button>
          )}
        </AnimatePresence>

        <motion.div
          initial={false}
          animate={
            isOpen
              ? { opacity: 0, transition: { duration: 0.34, delay: 0.08 } }
              : { opacity: 1, transition: { duration: 0.45, delay: 0.45 } }
          }
          style={{ height: closedCoreHeight }}
          className="closed-roll-core relative mx-6 flex items-center justify-center overflow-hidden border-x border-neutral-400 dark:border-neutral-700 sm:mx-8"
        >
          {isPullReady && !isOpen && (
            <span className="font-mono text-[10px] tracking-[0.22em] text-neutral-700 uppercase dark:text-neutral-300">
              {copy.pullToOpenHint}
            </span>
          )}
        </motion.div>

        <motion.div
          initial={false}
          animate={
            isOpen
              ? {
                  height: 'auto',
                  opacity: 1,
                  transition: {
                    height: { duration: 1.18, delay: 0.16, ease: [0.22, 1, 0.36, 1] },
                    opacity: { duration: 0.55, delay: 0.18 },
                  },
                }
              : {
                  height: 0,
                  opacity: 0,
                  transition: {
                    height: { duration: 0.88, delay: 0.08, ease: [0.4, 0, 0.2, 1] },
                    opacity: { duration: 0.36, delay: 0.44 },
                  },
                }
          }
          className="overflow-hidden"
        >
          <motion.div
            initial={false}
            animate={
              isOpen
                ? { y: 0, scaleY: 1 }
                : { y: -24, scaleY: 0.96 }
            }
            transition={{
              duration: isOpen ? 1.12 : 0.72,
              delay: isOpen ? 0.18 : 0.04,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="scroll-sheet relative mx-3 origin-top border-x border-neutral-300 p-3 text-neutral-950 dark:border-neutral-800 dark:text-neutral-100 sm:mx-7 sm:p-6"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-6 bg-gradient-to-b from-black/[0.09] to-transparent dark:from-black/60"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t from-black/[0.09] to-transparent dark:from-black/60"
            />
            <div className="relative border border-neutral-200 px-4 py-9 dark:border-neutral-800 sm:px-12 sm:py-14">
              <motion.span
                aria-hidden="true"
                animate={isOpen ? { opacity: 1, x: 0, y: 0 } : { opacity: 0, x: -8, y: -8 }}
                transition={{ duration: 0.55, delay: isOpen ? 0.48 : 0, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-none absolute top-2 left-2 h-3 w-3 border-t border-l border-neutral-400 dark:border-neutral-600"
              />
              <motion.span
                aria-hidden="true"
                animate={isOpen ? { opacity: 1, x: 0, y: 0 } : { opacity: 0, x: 8, y: -8 }}
                transition={{ duration: 0.55, delay: isOpen ? 0.48 : 0, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-none absolute top-2 right-2 h-3 w-3 border-t border-r border-neutral-400 dark:border-neutral-600"
              />
              <motion.span
                aria-hidden="true"
                animate={isOpen ? { opacity: 1, x: 0, y: 0 } : { opacity: 0, x: -8, y: 8 }}
                transition={{ duration: 0.55, delay: isOpen ? 0.48 : 0, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-none absolute bottom-2 left-2 h-3 w-3 border-b border-l border-neutral-400 dark:border-neutral-600"
              />
              <motion.span
                aria-hidden="true"
                animate={isOpen ? { opacity: 1, x: 0, y: 0 } : { opacity: 0, x: 8, y: 8 }}
                transition={{ duration: 0.55, delay: isOpen ? 0.48 : 0, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-none absolute right-2 bottom-2 h-3 w-3 border-r border-b border-neutral-400 dark:border-neutral-600"
              />

              <motion.div
                initial={false}
                animate={isOpen ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }}
                transition={{ duration: 0.6, delay: isOpen ? 0.38 : 0, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-col items-center border-b border-neutral-200 pb-9 text-center dark:border-neutral-800"
              >
                <PhysicalButton
                  onClick={onClose}
                  magneticStrength={4}
                  tiltStrength={11}
                  hapticMs={7}
                  soundMode="none"
                  aria-label={copy.clickToCloseHint}
                  title={copy.clickToCloseHint}
                  className="cursor-pointer rounded-full border border-neutral-300 bg-black p-0.5 shadow-sm ring-1 ring-black/5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-neutral-950 dark:border-neutral-700 dark:ring-white/10 dark:focus-visible:outline-white"
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-1.5 z-10 rounded-full border border-white/20"
                  />
                  <img
                    src={fedoraSeal}
                    alt={copy.title}
                    referrerPolicy="no-referrer"
                    className="h-16 w-16 rounded-full object-cover grayscale contrast-125 sm:h-18 sm:w-18"
                  />
                  <motion.span
                    aria-hidden="true"
                    style={{ backgroundImage: sealSheenBg }}
                    className="pointer-events-none absolute inset-0 rounded-full"
                  />
                </PhysicalButton>

                <p className="mt-5 text-[11px] font-medium tracking-[0.24em] text-neutral-600 uppercase dark:text-neutral-400">
                  {copy.ledgerKicker}
                </p>

                <h1 className="mt-1.5 font-display text-4xl font-semibold tracking-tight text-neutral-950 text-balance dark:text-white sm:text-5xl">
                  {copy.title}
                </h1>

                <div
                  aria-hidden="true"
                  className="mt-4 flex items-center gap-3 text-neutral-300 dark:text-neutral-700"
                >
                  <motion.span
                    animate={isOpen ? { scaleX: 1 } : { scaleX: 0 }}
                    transition={{ duration: 0.65, delay: isOpen ? 0.56 : 0, ease: [0.22, 1, 0.36, 1] }}
                    className="h-px w-12 origin-right bg-current"
                  />
                  <motion.span
                    animate={isOpen ? { rotate: 45, scale: 1 } : { rotate: 0, scale: 0 }}
                    transition={{ type: 'spring', stiffness: 280, damping: 20, delay: isOpen ? 0.62 : 0 }}
                    className="h-1.5 w-1.5 border border-current"
                  />
                  <motion.span
                    animate={isOpen ? { scaleX: 1 } : { scaleX: 0 }}
                    transition={{ duration: 0.65, delay: isOpen ? 0.56 : 0, ease: [0.22, 1, 0.36, 1] }}
                    className="h-px w-12 origin-left bg-current"
                  />
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 font-mono text-xs tracking-wider text-neutral-600 uppercase tabular-nums dark:text-neutral-400">
                  <span>{headerCountText}</span>
                  {distinctRoles.length > 0 && (
                    <>
                      <span aria-hidden="true" className="text-neutral-400 dark:text-neutral-600">
                        ·
                      </span>
                      <span>{copy.rolesCountLabel(distinctRoles.length)}</span>
                    </>
                  )}
                  {syncLabel && (
                    <>
                      <span aria-hidden="true" className="text-neutral-400 dark:text-neutral-600">
                        ·
                      </span>
                      <span>{syncLabel}</span>
                    </>
                  )}
                  {onRefresh && (
                    <button
                      type="button"
                      onClick={onRefresh}
                      disabled={isRefreshing}
                      aria-label={copy.refreshLabel}
                      title={copy.refreshLabel}
                      className="-m-1.5 inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-sm text-neutral-600 transition-colors hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 disabled:opacity-40 dark:text-neutral-400 dark:hover:text-white dark:focus-visible:outline-white"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                    </button>
                  )}
                </div>
              </motion.div>

              {!isLoading && members.length > 0 && (
                <div className="border-b border-neutral-200 py-4 dark:border-neutral-800">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <label className="relative flex min-h-[40px] min-w-0 flex-1 items-center border-b border-neutral-300 pb-1 transition-colors focus-within:border-neutral-950 dark:border-neutral-700 dark:focus-within:border-white sm:max-w-xs">
                      <Search
                        aria-hidden="true"
                        className="me-2.5 h-3.5 w-3.5 shrink-0 text-neutral-500 dark:text-neutral-400"
                      />
                      <input
                        ref={searchInputRef}
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={copy.searchPlaceholder}
                        className="w-full min-w-0 bg-transparent py-1.5 text-xs text-neutral-950 placeholder:text-neutral-500 focus:outline-none dark:text-neutral-100 dark:placeholder:text-neutral-500"
                      />
                      {!searchQuery && (
                        <kbd
                          aria-hidden="true"
                          className="ms-1.5 hidden shrink-0 font-mono text-[10px] text-neutral-400 dark:text-neutral-600 sm:inline-block"
                        >
                          /
                        </kbd>
                      )}
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playTapDetent();
                            setSearchQuery('');
                          }}
                          aria-label={copy.clearFilterLabel}
                          className="-me-1.5 ms-1 inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center text-neutral-500 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </label>

                    {distinctRoles.length > 1 && (
                      <div
                        role="tablist"
                        aria-label="Filter by rank"
                        className="flex flex-wrap items-center gap-x-3 gap-y-1"
                        onKeyDown={(e) => {
                          const allTabs = ['ALL', ...distinctRoles] as const;
                          const idx = allTabs.indexOf(selectedRole as (typeof allTabs)[number]);
                          if (idx < 0) return;
                          const nextKey = isRtl ? 'ArrowLeft' : 'ArrowRight';
                          const prevKey = isRtl ? 'ArrowRight' : 'ArrowLeft';
                          let targetIdx: number | null = null;
                          if (e.key === nextKey) targetIdx = (idx + 1) % allTabs.length;
                          else if (e.key === prevKey)
                            targetIdx = (idx - 1 + allTabs.length) % allTabs.length;
                          else if (e.key === 'Home') targetIdx = 0;
                          else if (e.key === 'End') targetIdx = allTabs.length - 1;
                          if (targetIdx !== null) {
                            e.preventDefault();
                            const nextRole = allTabs[targetIdx];
                            if (nextRole !== selectedRole) {
                              soundEngine.playPageTurn();
                              setSelectedRole(nextRole);
                            }
                            const buttons = e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]');
                            buttons[targetIdx]?.focus();
                          }
                        }}
                      >
                        {(['ALL', ...distinctRoles] as const).map((role) => {
                          const active = selectedRole === role;
                          const label = role === 'ALL' ? copy.allRolesLabel : role;
                          return (
                            <button
                              key={role}
                              type="button"
                              role="tab"
                              tabIndex={active ? 0 : -1}
                              aria-selected={active}
                              onClick={() => {
                                if (selectedRole !== role) {
                                  soundEngine.playPageTurn();
                                  setSelectedRole(role);
                                }
                              }}
                              className={`relative inline-flex min-h-[40px] cursor-pointer items-center px-1 text-xs font-medium tracking-wider uppercase whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white ${
                                active
                                  ? 'text-neutral-950 dark:text-white'
                                  : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-neutral-200'
                              }`}
                            >
                              <span>{label}</span>
                              {active && (
                                <motion.span
                                  layoutId="role-tab-underline"
                                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                                  className="absolute right-0 bottom-1.5 left-0 h-px bg-neutral-950 dark:bg-white"
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  {(searchQuery.trim() !== '' || selectedRole !== 'ALL') && filteredMembers.length > 0 && (
                    <div className="mt-2.5 flex items-center justify-between text-[11px] font-mono text-neutral-600 tabular-nums dark:text-neutral-400">
                      <span>{copy.filteredCountLabel(filteredMembers.length, members.length)}</span>
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playPageTurn();
                          setSearchQuery('');
                          setSelectedRole('ALL');
                        }}
                        className="cursor-pointer underline decoration-neutral-400 underline-offset-4 transition-colors hover:text-neutral-950 dark:decoration-neutral-600 dark:hover:text-white"
                      >
                        {copy.clearFilterLabel}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {isLoading ? (
                <div className="space-y-4 py-10" aria-busy="true">
                  {[0, 1, 2].map((row) => (
                    <div
                      key={row}
                      className="flex items-center gap-4 border-b border-neutral-200/70 pb-4 dark:border-neutral-800/70"
                    >
                      <div className="h-14 w-14 animate-pulse rounded-full bg-neutral-200 dark:bg-neutral-800" />
                      <div className="flex-1 space-y-2">
                        <div className="h-5 w-40 animate-pulse bg-neutral-200 dark:bg-neutral-800" />
                        <div className="h-3 w-28 animate-pulse bg-neutral-200/80 dark:bg-neutral-800/80" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : members.length === 0 ? (
                <motion.div
                  initial={false}
                  animate={isOpen ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
                  transition={{ duration: 0.55, delay: isOpen ? 0.52 : 0, ease: [0.22, 1, 0.36, 1] }}
                  className="mx-auto max-w-md py-14 text-center"
                >
                  <h2 className="font-display text-2xl font-semibold text-neutral-900 dark:text-neutral-100">
                    {hasError ? copy.syncErrorHint : copy.waitingSyncTitle}
                  </h2>
                  {!hasError && (
                    <p className="mt-3 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                      {copy.waitingSyncHint}
                    </p>
                  )}
                  {hasError && onRefresh && (
                    <PhysicalButton
                      onClick={onRefresh}
                      className="mt-5 inline-flex min-h-[40px] cursor-pointer items-center gap-2 border border-neutral-300 px-5 py-2 text-xs font-medium tracking-wider text-neutral-950 uppercase transition-colors hover:bg-neutral-950 hover:text-white dark:border-neutral-700 dark:text-white dark:hover:bg-white dark:hover:text-neutral-950"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                      <span className="relative z-10">{copy.retryLabel}</span>
                    </PhysicalButton>
                  )}
                </motion.div>
              ) : filteredMembers.length === 0 ? (
                <div className="mx-auto max-w-md py-14 text-center">
                  <h2 className="font-display text-2xl font-semibold text-neutral-900 dark:text-neutral-100">
                    {copy.noMatchesTitle}
                  </h2>
                  <p className="mt-2 text-xs text-neutral-600 dark:text-neutral-400">
                    {copy.noMatchesHint}
                  </p>
                  <PhysicalButton
                    onClick={() => {
                      soundEngine.playPageTurn();
                      setSearchQuery('');
                      setSelectedRole('ALL');
                    }}
                    className="mt-5 inline-flex min-h-[40px] cursor-pointer items-center border border-neutral-300 px-5 py-2 text-xs font-medium tracking-wider text-neutral-950 uppercase transition-colors hover:bg-neutral-950 hover:text-white dark:border-neutral-700 dark:text-white dark:hover:bg-white dark:hover:text-neutral-950"
                  >
                    <span className="relative z-10">{copy.clearFilterLabel}</span>
                  </PhysicalButton>
                </div>
              ) : (
                <ul className="divide-y divide-neutral-200 pt-2 dark:divide-neutral-800/90">
                  {filteredMembers.map((member, index) => {
                    const year = formatYear(member.joinedAt);
                    const fullJoinedDate = formatFullDate(member.joinedAt, lang);
                    const originalIdx = members.indexOf(member);
                    const rankNumber = originalIdx >= 0 ? originalIdx + 1 : index + 1;
                    const isLeader = rankNumber === 1 && selectedRole === 'ALL' && !searchQuery.trim();
                    return (
                      <RosterMemberRow
                        key={member.id}
                        member={member}
                        index={index}
                        rankNumber={rankNumber}
                        isLeader={isLeader}
                        isOpen={isOpen}
                        isRtl={isRtl}
                        isCopied={copiedId === member.id}
                        isExpanded={expandedId === member.id}
                        sinceText={year ? copy.sinceLabel(year) : ''}
                        fullJoinedDate={fullJoinedDate}
                        joinedDateLabel={copy.joinedDateLabel}
                        ranksLabel={copy.ranksLabel}
                        copiedLabel={copy.copiedLabel}
                        copyUsernameHint={copy.copyUsernameHint}
                        expandDetailsLabel={copy.expandDetailsLabel}
                        collapseDetailsLabel={copy.collapseDetailsLabel}
                        onCopy={(m) => void handleCopyUsername(m)}
                        onToggleExpand={handleToggleExpand}
                      />
                    );
                  })}
                </ul>
              )}

              <motion.div
                initial={false}
                animate={isOpen ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
                transition={{ duration: 0.55, delay: isOpen ? 0.72 : 0, ease: [0.22, 1, 0.36, 1] }}
                className="mt-8 flex flex-col items-center border-t border-neutral-200 pt-8 text-center dark:border-neutral-800"
              >
                <p className="text-xs tracking-wide text-neutral-600 dark:text-neutral-400">
                  {copy.discordInviteLabel}
                </p>
                <div className="mt-3 flex max-w-full items-center gap-2">
                  <PhysicalLink
                    href="https://discord.gg/zFkbjJKj4"
                    target="_blank"
                    rel="noopener noreferrer"
                    dir="ltr"
                    magneticStrength={3}
                    tiltStrength={8}
                    hapticMs={8}
                    className="inline-flex min-h-[44px] max-w-full items-center justify-center gap-2 whitespace-nowrap border border-neutral-300 px-4 py-2.5 font-mono text-[11px] tracking-normal text-neutral-900 transition-colors duration-150 hover:border-neutral-950 hover:bg-neutral-950 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-neutral-950 dark:border-neutral-700 dark:text-neutral-100 dark:hover:border-white dark:hover:bg-white dark:hover:text-neutral-950 dark:focus-visible:outline-white sm:px-5 sm:py-3 sm:text-xs sm:tracking-wider"
                  >
                    <span className="relative z-10 truncate">
                      <span className="hidden sm:inline">https://</span>discord.gg/zFkbjJKj4
                    </span>
                    <ArrowUpRight className="relative z-10 h-3.5 w-3.5 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </PhysicalLink>
                  <PhysicalButton
                    onClick={() => void handleCopyInvite()}
                    magneticStrength={2.5}
                    tiltStrength={8}
                    hapticMs={8}
                    soundMode="none"
                    aria-label={copiedInvite ? copy.copiedLabel : copy.copyInviteLabel}
                    title={copiedInvite ? copy.copiedLabel : copy.copyInviteLabel}
                    className="inline-flex h-[44px] w-[44px] shrink-0 cursor-pointer items-center justify-center border border-neutral-300 text-neutral-700 transition-colors duration-150 hover:border-neutral-950 hover:bg-neutral-950 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-neutral-950 dark:border-neutral-700 dark:text-neutral-300 dark:hover:border-white dark:hover:bg-white dark:hover:text-neutral-950 dark:focus-visible:outline-white"
                  >
                    {copiedInvite ? (
                      <Check className="relative z-10 h-3.5 w-3.5" />
                    ) : (
                      <Copy className="relative z-10 h-3.5 w-3.5" />
                    )}
                  </PhysicalButton>
                </div>
              </motion.div>
            </div>
          </motion.div>
        </motion.div>

        <motion.button
          type="button"
          onClick={handleRodClick}
          onPointerDown={handlePullPointerDown}
          onPointerMove={handlePullPointerMove}
          onPointerUp={handlePullPointerUp}
          onPointerCancel={handlePullPointerUp}
          whileHover={{ scale: 1.008 }}
          whileTap={{ scale: 0.992 }}
          transition={{ type: 'spring', stiffness: 400, damping: 26 }}
          aria-label={isOpen ? copy.clickToCloseHint : copy.clickToOpen}
          title={isOpen ? copy.clickToCloseHint : copy.clickToOpen}
          style={{
            y: smoothPullY,
            touchAction: 'none',
          }}
          className="group relative z-20 flex w-full cursor-pointer items-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-neutral-950 dark:focus-visible:outline-white"
        >
          <ScrollFinial side="left" />
          <div className="scroll-rod-bottom relative flex h-10 flex-1 items-center justify-center overflow-hidden border-y border-neutral-400 shadow-[0_18px_38px_rgba(0,0,0,0.22)] transition-all duration-200 group-hover:brightness-105 dark:border-neutral-700 dark:shadow-[0_22px_48px_rgba(0,0,0,0.92)] sm:h-11">
            <motion.span
              aria-hidden="true"
              initial={false}
              animate={{
                y: isOpen ? ['120%', '-120%'] : ['-120%', '120%'],
                opacity: [0, 0.45, 0],
              }}
              transition={{ duration: 1.15, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-none absolute inset-x-0 h-3 bg-gradient-to-b from-transparent via-white/50 to-transparent dark:via-white/25"
            />
            <motion.span
              aria-hidden="true"
              style={{ backgroundImage: rodSheenBg }}
              className="pointer-events-none absolute inset-0 opacity-75"
            />
            {isPullReady && isOpen && (
              <span className="relative z-10 font-mono text-[10px] tracking-[0.22em] text-neutral-800 uppercase dark:text-neutral-200">
                {copy.pullToCloseHint}
              </span>
            )}
          </div>
          <ScrollFinial side="right" />
        </motion.button>
      </motion.div>

      <AnimatePresence mode="wait" initial={false}>
        {!isOpen ? (
          <motion.div
            key="closed-caption"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.46, delay: 0.56 } }}
            exit={{ opacity: 0, y: -8, transition: { duration: 0.2 } }}
            style={{
              x: captionX,
              y: captionPullY,
            }}
            className="mt-10 flex flex-col items-center text-center"
          >
            <PhysicalButton
              onClick={onOpen}
              magneticStrength={4}
              tiltStrength={6}
              hapticMs={10}
              soundMode="none"
              className="cursor-pointer rounded-sm px-4 py-1.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-neutral-950 dark:focus-visible:outline-white"
            >
              <h1 className="relative z-10 font-display text-4xl font-semibold tracking-tight text-neutral-950 text-balance transition-opacity duration-200 hover:opacity-80 dark:text-white sm:text-5xl">
                {copy.title}
              </h1>
            </PhysicalButton>

            <div
              aria-hidden="true"
              className="mt-4 flex items-center gap-3 text-neutral-400 dark:text-neutral-600"
            >
              <span className="h-px w-8 bg-current" />
              <motion.span
                animate={prefersReducedMotion ? undefined : { rotate: [45, 135, 45] }}
                transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
                className="h-1.5 w-1.5 border border-current"
              />
              <span className="h-px w-8 bg-current" />
            </div>

            <motion.p
              animate={prefersReducedMotion ? undefined : { opacity: [0.68, 1, 0.68] }}
              transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
              className="mt-4 text-xs font-medium tracking-[0.22em] text-neutral-700 uppercase dark:text-neutral-400"
            >
              {copy.clickToOpen}
            </motion.p>
          </motion.div>
        ) : (
          <motion.p
            key="open-caption"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.45, delay: 0.92 } }}
            exit={{ opacity: 0, transition: { duration: 0.18 } }}
            className="mt-6 text-center text-[11px] font-medium tracking-[0.2em] text-neutral-600 uppercase dark:text-neutral-400"
          >
            {copy.clickToCloseHint}
          </motion.p>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {isOpen && showBackToTop && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="fixed right-4 bottom-4 z-40 sm:right-6 sm:bottom-6"
          >
            <PhysicalButton
              onClick={() => {
                soundEngine.playPageTurn();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              magneticStrength={2}
              tiltStrength={8}
              hapticMs={6}
              soundMode="none"
              aria-label={copy.backToTopLabel}
              title={copy.backToTopLabel}
              className="inline-flex h-11 w-11 cursor-pointer items-center justify-center border border-neutral-300 bg-white/90 text-neutral-800 shadow-sm backdrop-blur-xs transition-colors hover:border-neutral-950 hover:bg-neutral-950 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:border-neutral-800 dark:bg-neutral-950/90 dark:text-neutral-200 dark:hover:border-white dark:hover:bg-white dark:hover:text-neutral-950 dark:focus-visible:outline-white"
            >
              <ArrowUp className="relative z-10 h-4 w-4" />
            </PhysicalButton>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
