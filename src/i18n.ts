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
  searchPlaceholder: string;
  allRolesLabel: string;
  clearFilterLabel: string;
  noMatchesTitle: string;
  noMatchesHint: string;
  refreshLabel: string;
  syncedJustNow: string;
  syncedMinutesAgo: (mins: number) => string;
  syncedHoursAgo: (hours: number) => string;
  syncedDateLabel: (dateStr: string) => string;
  pullToOpenHint: string;
  pullToCloseHint: string;
  syncErrorHint: string;
  retryLabel: string;
  rolesCountLabel: (count: number) => string;
  joinedDateLabel: string;
  ranksLabel: string;
  expandDetailsLabel: string;
  collapseDetailsLabel: string;
  copyInviteLabel: string;
  backToTopLabel: string;
  filteredCountLabel: (shown: number, total: number) => string;
}

const COPY: Record<Language, CopyBundle> = {
  en: {
    title: 'Mafia Family',
    subtitle: 'Official Family Registry',
    clickToOpen: 'Click or pull scroll to open',
    clickToCloseHint: 'Click scroll rod or press Esc to close',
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
    searchPlaceholder: 'Search member, role, or @handle…',
    allRolesLabel: 'All',
    clearFilterLabel: 'Reset',
    noMatchesTitle: 'No matching records',
    noMatchesHint: 'Try clearing the search query or selecting another rank.',
    refreshLabel: 'Refresh roster',
    syncedJustNow: 'Synced just now',
    syncedMinutesAgo: (mins) => `Synced ${mins}m ago`,
    syncedDateLabel: (dateStr) => `Synced ${dateStr}`,
    syncedHoursAgo: (hours) => `Synced ${hours}h ago`,
    pullToOpenHint: 'Release to unroll',
    pullToCloseHint: 'Release to roll up',
    syncErrorHint: 'Unable to reach the registry server.',
    retryLabel: 'Retry',
    rolesCountLabel: (count) => `${count} ${count === 1 ? 'rank' : 'ranks'}`,
    joinedDateLabel: 'Inducted',
    ranksLabel: 'Ranks',
    expandDetailsLabel: 'Show member details',
    collapseDetailsLabel: 'Hide member details',
    copyInviteLabel: 'Copy invite link',
    backToTopLabel: 'Back to top',
    filteredCountLabel: (shown, total) => `Showing ${shown} of ${total}`,
  },
  ar: {
    title: 'عائلة المافيا',
    subtitle: 'السجل الرسمي للعائلة',
    clickToOpen: 'اضغط أو اسحب المخطوطة للفتح',
    clickToCloseHint: 'اضغط على طرف المخطوطة أو Esc للإغلاق',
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
    searchPlaceholder: 'ابحث بالاسم أو الرتبة أو المعرّف…',
    allRolesLabel: 'الكل',
    clearFilterLabel: 'إعادة ضبط',
    noMatchesTitle: 'لا توجد نتائج مطابقة',
    noMatchesHint: 'جرّب مسح البحث أو اختيار رتبة أخرى.',
    refreshLabel: 'تحديث القائمة',
    syncedJustNow: 'تم التحديث للتو',
    syncedMinutesAgo: (mins) => `تم التحديث منذ ${mins} د`,
    syncedHoursAgo: (hours) => `تم التحديث منذ ${hours} س`,
    syncedDateLabel: (dateStr) => `تحديث ${dateStr}`,
    pullToOpenHint: 'اترك لفتح المخطوطة',
    pullToCloseHint: 'اترك لطيّ المخطوطة',
    syncErrorHint: 'تعذّر الاتصال بخادم السجل.',
    retryLabel: 'إعادة المحاولة',
    rolesCountLabel: (count) => `${count} رتب`,
    joinedDateLabel: 'تاريخ الانضمام',
    ranksLabel: 'الرتب',
    expandDetailsLabel: 'عرض تفاصيل العضو',
    collapseDetailsLabel: 'إخفاء تفاصيل العضو',
    copyInviteLabel: 'نسخ رابط الدعوة',
    backToTopLabel: 'العودة للأعلى',
    filteredCountLabel: (shown, total) => `عرض ${shown} من ${total}`,
  },
};

export function getCopy(lang: Language): CopyBundle {
  return COPY[lang];
}
