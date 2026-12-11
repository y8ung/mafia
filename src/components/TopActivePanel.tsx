import { motion } from 'motion/react';
import { Check, Copy } from 'lucide-react';
import { getCopy, type Language } from '../i18n';
import type { ActivityStats, SyndicateMember } from '../types/roster';
import { soundEngine } from '../utils/soundEngine';

interface TopActivePanelProps {
  lang: Language;
  members: SyndicateMember[];
  activityStats?: ActivityStats | null;
  inviteOnlineCount?: number | null;
  copiedId: string | null;
  onCopyMember: (member: { id: string; username: string }) => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

function formatRelativeActive(iso: string | null | undefined, lang: Language): string | null {
  if (!iso) return null;
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return null;
  const copy = getCopy(lang);
  const diffMins = Math.max(0, Math.floor((Date.now() - ts) / 60_000));
  if (diffMins < 2) return copy.activeJustNow;
  if (diffMins < 60) return copy.activeMinsAgo(diffMins);
  const diffHours = Math.floor(diffMins / 60);
  return copy.activeHoursAgo(diffHours);
}

export function TopActivePanel({
  lang,
  members,
  activityStats,
  inviteOnlineCount,
  copiedId,
  onCopyMember,
}: TopActivePanelProps) {
  const copy = getCopy(lang);

  // Build ranked speakers list from either explicit activityStats or member-level messagesToday
  const memberSpeakers = members
    .filter((m) => typeof m.messagesToday === 'number' && m.messagesToday > 0)
    .sort((a, b) => (b.messagesToday ?? 0) - (a.messagesToday ?? 0));

  const rankedActive =
    activityStats && activityStats.topActive.length > 0
      ? activityStats.topActive
      : memberSpeakers.map((m) => ({
          id: m.id,
          username: m.username,
          displayName: m.displayName,
          avatarUrl: m.avatarUrl,
          primaryRole: m.primaryRole,
          messagesToday: m.messagesToday ?? 0,
          messagesWeek: m.messagesWeek,
          voiceMinutesToday: m.voiceMinutesToday,
          lastActiveAt: m.lastActiveAt ?? null,
        }));

  const hasMessageTelemetry = rankedActive.length > 0;
  const totalMessagesToday =
    activityStats?.totalMessagesToday ??
    rankedActive.reduce((sum, entry) => sum + entry.messagesToday, 0);
  const activeSpeakersToday = activityStats?.activeSpeakersToday ?? rankedActive.length;
  const maxMsgs = hasMessageTelemetry ? Math.max(1, rankedActive[0]?.messagesToday ?? 1) : 1;

  // Honest fallback list when Discord bot message history hasn't synced yet: newest/senior roster entries
  const fallbackRosterOrder = [...members]
    .sort((a, b) => {
      const aJoined = a.joinedAt ? Date.parse(a.joinedAt) : 0;
      const bJoined = b.joinedAt ? Date.parse(b.joinedAt) : 0;
      if (a.rankOrder !== b.rankOrder) return a.rankOrder - b.rankOrder;
      return bJoined - aJoined;
    })
    .slice(0, 8);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="py-6"
    >
      <div className="border-b border-neutral-200 pb-5 dark:border-neutral-800">
        <h2 className="font-display text-2xl font-semibold text-neutral-950 dark:text-white sm:text-3xl">
          {copy.topActiveHeading}
        </h2>
        <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
          {copy.topActiveSubheading}
        </p>

        {/* Unboxed 3-column summary metrics with hairline dividers */}
        <dl className="mt-4 grid grid-cols-3 divide-x divide-neutral-200 border-y border-neutral-200 py-3 dark:divide-neutral-800 dark:border-neutral-800 sm:mt-5 sm:py-4">
          {[
            { label: copy.totalMsgsTodayLabel, value: totalMessagesToday.toLocaleString(), delay: 0.04 },
            { label: copy.activeSendersLabel, value: activeSpeakersToday, delay: 0.09 },
            { label: copy.onlineNowLabel, value: inviteOnlineCount ?? '—', delay: 0.14 },
          ].map((stat) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: stat.delay, ease: [0.22, 1, 0.36, 1] }}
              className="px-1.5 text-center sm:px-4"
            >
              <dt className="font-mono text-[9px] leading-tight tracking-[0.06em] text-neutral-500 uppercase dark:text-neutral-400 sm:text-[10px] sm:tracking-[0.14em]">
                {stat.label}
              </dt>
              <dd className="mt-1 font-display text-xl font-semibold text-neutral-950 tabular-nums dark:text-white sm:text-3xl">
                {stat.value}
              </dd>
            </motion.div>
          ))}
        </dl>
      </div>

      {hasMessageTelemetry ? (
        <ol className="divide-y divide-neutral-200 pt-2 dark:divide-neutral-800/90">
          {rankedActive.map((entry, idx) => {
            const sharePct = Math.max(6, Math.round((entry.messagesToday / maxMsgs) * 100));
            const activeTime = formatRelativeActive(entry.lastActiveAt, lang);
            const isCopied = copiedId === entry.id;

            return (
              <motion.li
                key={entry.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.38, delay: Math.min(idx * 0.045, 0.32), ease: [0.22, 1, 0.36, 1] }}
              >
                <motion.button
                  type="button"
                  onClick={() => onCopyMember({ id: entry.id, username: entry.username })}
                  onPointerEnter={(e) => {
                    if (e.pointerType === 'mouse') soundEngine.playHoverTick();
                  }}
                  whileHover={{ x: lang === 'ar' ? -4 : 4 }}
                  whileTap={{ scale: 0.988 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                  className="group -mx-1 flex w-[calc(100%+0.5rem)] cursor-pointer items-center justify-between gap-2.5 rounded-sm px-1.5 py-3.5 text-start transition-colors hover:bg-neutral-950/[0.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:hover:bg-white/[0.035] dark:focus-visible:outline-white sm:-mx-2 sm:w-[calc(100%+1rem)] sm:gap-4 sm:px-2.5 sm:py-4"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-4">
                    <span
                      className={`w-6 shrink-0 border-e border-neutral-200 pe-1.5 font-mono text-[11px] tabular-nums transition-colors dark:border-neutral-800 sm:w-7 sm:pe-2 sm:text-xs ${
                        idx === 0
                          ? 'font-semibold text-neutral-950 dark:text-white'
                          : 'text-neutral-500 group-hover:text-neutral-950 dark:text-neutral-400 dark:group-hover:text-neutral-200'
                      }`}
                    >
                      {String(idx + 1).padStart(2, '0')}
                    </span>

                    {entry.avatarUrl ? (
                      <div className="shrink-0 rounded-full border border-neutral-300 p-0.5 transition-all duration-200 group-hover:scale-105 group-hover:border-neutral-950 dark:border-neutral-700 dark:group-hover:border-white">
                        <img
                          src={entry.avatarUrl}
                          alt={entry.displayName}
                          referrerPolicy="no-referrer"
                          className="h-9 w-9 rounded-full object-cover grayscale contrast-125 sm:h-11 sm:w-11"
                        />
                      </div>
                    ) : (
                      <div
                        aria-hidden="true"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-neutral-900 bg-neutral-950 font-display text-xs font-semibold text-white transition-transform duration-200 group-hover:scale-105 dark:border-neutral-300 dark:bg-white dark:text-neutral-950 sm:h-11 sm:w-11 sm:text-sm"
                      >
                        {getInitials(entry.displayName)}
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-2">
                        <span
                          dir="auto"
                          className="truncate font-display text-lg font-semibold text-neutral-950 dark:text-white sm:text-[22px]"
                        >
                          {entry.displayName}
                        </span>
                      </div>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[10.5px] text-neutral-600 dark:text-neutral-400 sm:gap-x-2 sm:text-[11px]">
                        <span dir="auto" className="font-medium uppercase">
                          {entry.primaryRole}
                        </span>
                        {entry.voiceMinutesToday != null && entry.voiceMinutesToday > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {copy.voiceMinsToday(entry.voiceMinutesToday)}
                            </span>
                          </>
                        )}
                        {activeTime && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{activeTime}</span>
                          </>
                        )}
                      </p>
                      <div className="mt-2 h-[2px] w-full max-w-xs overflow-hidden bg-neutral-200 dark:bg-neutral-800 sm:mt-2.5">
                        <motion.div
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: sharePct / 100 }}
                          transition={{ duration: 0.72, delay: 0.08 + idx * 0.045, ease: [0.16, 1, 0.3, 1] }}
                          style={{ transformOrigin: lang === 'ar' ? 'right' : 'left' }}
                          className="h-full bg-neutral-950 dark:bg-white"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2 text-end sm:gap-2.5">
                    <div>
                      <p className="font-mono text-xs font-medium text-neutral-950 tabular-nums dark:text-white sm:text-sm">
                        {copy.msgsTodayCount(entry.messagesToday)}
                      </p>
                      {entry.messagesWeek != null && entry.messagesWeek > 0 && (
                        <p className="font-mono text-[9.5px] text-neutral-500 tabular-nums dark:text-neutral-400 sm:text-[10px]">
                          {copy.msgsWeekCount(entry.messagesWeek)}
                        </p>
                      )}
                    </div>
                    {isCopied ? (
                      <motion.span
                        initial={{ scale: 0.75, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ type: 'spring', stiffness: 450, damping: 22 }}
                      >
                        <Check className="h-3.5 w-3.5 text-neutral-950 dark:text-white" />
                      </motion.span>
                    ) : (
                      <Copy
                        aria-hidden="true"
                        className="h-3.5 w-3.5 text-neutral-400 opacity-45 transition-opacity group-hover:opacity-100 sm:opacity-0"
                      />
                    )}
                  </div>
                </motion.button>
              </motion.li>
            );
          })}
        </ol>
      ) : (
        <div className="pt-6">
          <div className="border border-neutral-200 px-5 py-5 text-center dark:border-neutral-800">
            <p className="font-display text-lg font-semibold text-neutral-900 dark:text-neutral-100">
              {copy.noMessageStatsTitle}
            </p>
            <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
              {copy.noMessageStatsHint}
            </p>
          </div>

          {fallbackRosterOrder.length > 0 && (
            <div className="mt-6">
              <h3 className="border-b border-neutral-200 pb-2 font-mono text-[11px] tracking-[0.18em] text-neutral-500 uppercase dark:border-neutral-800 dark:text-neutral-400">
                {copy.inductedRosterHeading}
              </h3>
              <ol className="divide-y divide-neutral-200 dark:divide-neutral-800/80">
                {fallbackRosterOrder.map((member, idx) => (
                  <li
                    key={member.id}
                    className="flex items-center justify-between gap-3 py-3 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="w-6 shrink-0 font-mono text-neutral-500 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span
                        dir="auto"
                        className="truncate font-display text-lg font-semibold text-neutral-950 dark:text-white"
                      >
                        {member.displayName}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 font-mono text-[11px] text-neutral-600 tabular-nums dark:text-neutral-400">
                      <span dir="auto" className="uppercase">
                        {member.primaryRole}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{copy.msgsTodayCount(0)}</span>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      )}
    </motion.div>
  );
}
