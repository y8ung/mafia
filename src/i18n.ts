export type Language = 'en' | 'ar';
export type ThemeMode = 'dark' | 'light';

interface CopyBundle {
  title: string;
  subtitle: string;
  clickToOpen: string;
  clickToCloseHint: string;
  ledgerKicker: string;
  membersLabel: (count: number, online?: number | null) => string;
  sinceLabel: (year: string) => string;
  discordInviteLabel: string;
  darkLabel: string;
  lightLabel: string;
  soundOnLabel: string;
  soundOffLabel: string;
  waitingSyncTitle: string;
  waitingSyncHint: string;
  copiedLabel: string;
  copyUsernameHint: string;
  serverMembersBadge: (total: number, online: number | null) => string;
}

const COPY: Record<Language, CopyBundle> = {
  en: {
    title: 'Mafia Family',
    subtitle: 'Official Family Registry',
    clickToOpen: 'Click scroll to open',
    clickToCloseHint: 'Click scroll rod to close',
    ledgerKicker: 'Sworn Roster',
    membersLabel: (count, online) => {
      const base = `${count} ${count === 1 ? 'Member' : 'Members'}`;
      return online != null ? `${base} · ${online} Online` : base;
    },
    sinceLabel: (year) => `Since ${year}`,
    discordInviteLabel: 'Join the Family on Discord',
    darkLabel: 'Dark',
    lightLabel: 'White',
    soundOnLabel: 'Sound on',
    soundOffLabel: 'Sound muted',
    waitingSyncTitle: 'Awaiting Discord Server Sync',
    waitingSyncHint:
      'Set DISCORD_BOT_TOKEN & DISCORD_GUILD_ID in Secrets, or push members from your Discord bot server to POST /api/discord/sync.',
    copiedLabel: 'Copied',
    copyUsernameHint: 'Click to copy username',
    serverMembersBadge: (total, online) =>
      online !== null
        ? `${total} Members in Server · ${online} Online`
        : `${total} Members in Server`,
  },
  ar: {
    title: 'عائلة المافيا',
    subtitle: 'السجل الرسمي للعائلة',
    clickToOpen: 'اضغط لفتح المخطوطة',
    clickToCloseHint: 'اضغط على طرف المخطوطة للإغلاق',
    ledgerKicker: 'قائمة الأعضاء',
    membersLabel: (count, online) => {
      const base = `${count} ${count === 1 ? 'عضو' : 'أعضاء'}`;
      return online != null ? `${base} · ${online} متصل الآن` : base;
    },
    sinceLabel: (year) => `منذ ${year}`,
    discordInviteLabel: 'انضم إلى سيرفر العائلة على ديسكورد',
    darkLabel: 'داكن',
    lightLabel: 'أبيض',
    soundOnLabel: 'تشغيل الصوت',
    soundOffLabel: 'كتم الصوت',
    waitingSyncTitle: 'بانتظار المزامنة مع سيرفر ديسكورد',
    waitingSyncHint:
      'أضف DISCORD_BOT_TOKEN و DISCORD_GUILD_ID في الإعدادات، أو أرسل قائمة الأعضاء من بوت ديسكورد إلى POST /api/discord/sync.',
    copiedLabel: 'تم النسخ',
    copyUsernameHint: 'اضغط لنسخ اسم المستخدم',
    serverMembersBadge: (total, online) =>
      online !== null
        ? `${total} عضو في السيرفر · ${online} متصل الآن`
        : `${total} عضو في السيرفر`,
  },
};

export function getCopy(lang: Language): CopyBundle {
  return COPY[lang];
}
