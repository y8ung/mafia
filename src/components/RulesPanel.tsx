import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronDown, Copy } from 'lucide-react';
import { getCopy, type Language } from '../i18n';
import { soundEngine } from '../utils/soundEngine';
import { PhysicalButton, triggerHaptic } from './PhysicalControl';

interface RulesPanelProps {
  lang: Language;
}

export function RulesPanel({ lang }: RulesPanelProps) {
  const copy = getCopy(lang);
  const [expandedRuleId, setExpandedRuleId] = useState<string | null>(copy.rulesList[0]?.id ?? null);
  const [copiedRules, setCopiedRules] = useState(false);

  const handleToggleRule = (id: string) => {
    const opening = expandedRuleId !== id;
    soundEngine.playDossierFold(opening);
    triggerHaptic(5);
    setExpandedRuleId(opening ? id : null);
  };

  const handleCopyAllRules = async () => {
    const text = [
      copy.rulesHeading,
      '',
      ...copy.rulesList.map(
        (rule, idx) => `${idx + 1}. ${rule.title} — ${rule.summary}\n   ${rule.detail}`,
      ),
    ].join('\n');

    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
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
      soundEngine.playCopyChime();
      triggerHaptic(8);
      setCopiedRules(true);
      window.setTimeout(() => setCopiedRules(false), 1800);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="py-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-neutral-200 pb-5 dark:border-neutral-800">
        <div>
          <h2 className="font-display text-2xl font-semibold text-neutral-950 dark:text-white sm:text-3xl">
            {copy.rulesHeading}
          </h2>
          <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
            {copy.rulesSubheading}
          </p>
        </div>

        <PhysicalButton
          onClick={() => void handleCopyAllRules()}
          magneticStrength={2}
          tiltStrength={6}
          hapticMs={7}
          soundMode="none"
          className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-2 border border-neutral-300 px-3.5 py-2 font-mono text-[11px] tracking-wider text-neutral-800 uppercase transition-colors hover:border-neutral-950 hover:bg-neutral-950 hover:text-white dark:border-neutral-700 dark:text-neutral-200 dark:hover:border-white dark:hover:bg-white dark:hover:text-neutral-950"
        >
          {copiedRules ? (
            <>
              <Check className="relative z-10 h-3.5 w-3.5" />
              <span className="relative z-10">{copy.copiedLabel}</span>
            </>
          ) : (
            <>
              <Copy className="relative z-10 h-3.5 w-3.5" />
              <span className="relative z-10">{copy.copyRulesLabel}</span>
            </>
          )}
        </PhysicalButton>
      </div>

      <ol className="divide-y divide-neutral-200 pt-2 dark:divide-neutral-800/90">
        {copy.rulesList.map((rule, index) => {
          const isExpanded = expandedRuleId === rule.id;
          return (
            <motion.li
              key={rule.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.36, delay: Math.min(index * 0.04, 0.28), ease: [0.22, 1, 0.36, 1] }}
            >
              <motion.button
                type="button"
                onClick={() => handleToggleRule(rule.id)}
                onPointerEnter={(e) => {
                  if (e.pointerType === 'mouse') soundEngine.playHoverTick();
                }}
                whileHover={{ x: lang === 'ar' ? -3 : 3 }}
                whileTap={{ scale: 0.99 }}
                transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                aria-expanded={isExpanded}
                className="group -mx-2 flex w-[calc(100%+1rem)] cursor-pointer items-start justify-between gap-4 rounded-sm px-2.5 py-4 text-start transition-colors hover:bg-neutral-950/[0.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:hover:bg-white/[0.035] dark:focus-visible:outline-white"
              >
                <div className="flex min-w-0 items-start gap-3 sm:gap-4">
                  <span
                    className={`mt-1 shrink-0 border-e border-neutral-200 pe-2.5 font-mono text-[11px] tabular-nums transition-colors dark:border-neutral-800 sm:pe-3 sm:text-xs ${
                      isExpanded
                        ? 'font-semibold text-neutral-950 dark:text-white'
                        : 'text-neutral-500 group-hover:text-neutral-950 dark:text-neutral-400 dark:group-hover:text-white'
                    }`}
                  >
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <p className="font-mono text-[9.5px] tracking-[0.16em] text-neutral-500 uppercase dark:text-neutral-400 sm:text-[10px] sm:tracking-[0.18em]">
                      {copy.ruleClausePrefix(index + 1)}
                    </p>
                    <h3 className="mt-0.5 font-display text-lg font-semibold text-neutral-950 dark:text-white sm:text-2xl">
                      {rule.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                      {rule.summary}
                    </p>
                  </div>
                </div>

                <ChevronDown
                  aria-hidden="true"
                  className={`mt-2 h-4 w-4 shrink-0 text-neutral-500 transition-transform duration-250 dark:text-neutral-400 ${
                    isExpanded ? 'rotate-180 text-neutral-950 dark:text-white' : ''
                  }`}
                />
              </motion.button>

              <AnimatePresence initial={false}>
                {isExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                    className="overflow-hidden"
                  >
                    <motion.div
                      initial={{ y: -4, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      exit={{ y: -4, opacity: 0 }}
                      transition={{ duration: 0.24, delay: 0.04 }}
                      className="ms-7 border-t border-neutral-200/70 pt-3 pb-4 text-xs leading-relaxed text-neutral-700 dark:border-neutral-800/70 dark:text-neutral-300 sm:ms-10"
                    >
                      {rule.detail}
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.li>
          );
        })}
      </ol>
    </motion.div>
  );
}
