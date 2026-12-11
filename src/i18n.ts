export type Language = 'en' | 'ar';
export type ThemeMode = 'dark' | 'light';

export interface RuleEntry {
  id: string;
  title: string;
  summary: string;
  detail: string;
}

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
  // Section tabs inside the scroll
  tabRoster: string;
  tabTopActive: string;
  tabRules: string;
  // Server age timer outside the scroll
  serverTimerKicker: string;
  serverFoundedPrefix: string;
  timerUnits: {
    days: string;
    hours: string;
    minutes: string;
    seconds: string;
  };
  timerSoundOn: string;
  timerSoundOff: string;
  // Wheel unfurl & resize
  wheelOpenHint: string;
  resizeHint: string;
  resetSizeLabel: string;
  // Top active stats
  topActiveHeading: string;
  topActiveSubheading: string;
  totalMsgsTodayLabel: string;
  activeSendersLabel: string;
  onlineNowLabel: string;
  msgsTodayCount: (count: number) => string;
  msgsWeekCount: (count: number) => string;
  voiceMinsToday: (mins: number) => string;
  activeJustNow: string;
  activeMinsAgo: (mins: number) => string;
  activeHoursAgo: (hours: number) => string;
  noMessageStatsTitle: string;
  noMessageStatsHint: string;
  inductedRosterHeading: string;
  // Rules menu
  rulesHeading: string;
  rulesSubheading: string;
  copyRulesLabel: string;
  ruleClausePrefix: (num: number) => string;
  rulesList: RuleEntry[];
}

const COPY: Record<Language, CopyBundle> = {
  en: {
    title: 'MafiaRegistry',
    subtitle: 'Official Family Registry',
    clickToOpen: 'Scroll down, pull, or click to open',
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
    syncedHoursAgo: (hours) => `Synced ${hours}h ago`,
    syncedDateLabel: (dateStr) => `Synced ${dateStr}`,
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
    tabRoster: 'Roster',
    tabTopActive: 'Top Active',
    tabRules: 'Rules',
    serverTimerKicker: 'Server Chronometer',
    serverFoundedPrefix: 'Founded',
    timerUnits: {
      days: 'Days',
      hours: 'Hours',
      minutes: 'Min',
      seconds: 'Sec',
    },
    timerSoundOn: 'Chronometer tick on',
    timerSoundOff: 'Chronometer tick muted',
    wheelOpenHint: 'Keep scrolling down to unroll',
    resizeHint: 'Drag edges to resize or corners to scale',
    resetSizeLabel: 'Reset size',
    topActiveHeading: 'Top Active Today',
    topActiveSubheading: 'Daily activity recorded across server channels since 00:00 UTC.',
    totalMsgsTodayLabel: 'Messages Today',
    activeSendersLabel: 'Active Members',
    onlineNowLabel: 'Online Now',
    msgsTodayCount: (count) => `${count} ${count === 1 ? 'msg' : 'msgs'} today`,
    msgsWeekCount: (count) => `${count} this week`,
    voiceMinsToday: (mins) => `${mins}m voice`,
    activeJustNow: 'Active now',
    activeMinsAgo: (mins) => `Active ${mins}m ago`,
    activeHoursAgo: (hours) => `Active ${hours}h ago`,
    noMessageStatsTitle: 'Daily message counts await bot history sync',
    noMessageStatsHint:
      'Enable Read Message History on the Discord bot or push messagesToday via /api/discord/sync to rank live speakers.',
    inductedRosterHeading: 'Recent & Senior Roster Order',
    rulesHeading: 'Family Code & Rules',
    rulesSubheading: 'Standing conduct governing every sworn member and guest on Discord.',
    copyRulesLabel: 'Copy full rules',
    ruleClausePrefix: (num) => `Article ${String(num).padStart(2, '0')}`,
    rulesList: [
      {
        id: 'respect',
        title: 'Respect Hierarchy & Every Member',
        summary: 'Zero harassment, hate speech, personal attacks, or needless drama.',
        detail:
          'Disagreements stay civil. Targeting members by race, religion, nationality, or background results in immediate moderation action.',
      },
      {
        id: 'channels',
        title: 'Keep Channels Clean & On-Topic',
        summary: 'Use each room for its stated purpose; no spam, flood pings, or unsolicited promos.',
        detail:
          'Avoid mass-mentioning roles, copypasta walls, or dropping external invite links and advertisements without leadership approval.',
      },
      {
        id: 'safety',
        title: 'No NSFW, Gore, or Malicious Links',
        summary: 'Strictly zero explicit content, shock media, or suspicious downloads.',
        detail:
          'Phishing domains, token grabbers, and unsafe executables result in an instant permanent ban to protect the family.',
      },
      {
        id: 'privacy',
        title: 'Guard Privacy & Confidentiality',
        summary: 'Never leak DMs, personal data, or private voice conversations.',
        detail:
          'Doxxing, sharing real-world details without consent, or recording private rooms without permission is strictly forbidden.',
      },
      {
        id: 'identity',
        title: 'Authentic Accounts Only',
        summary: 'No staff impersonation, deceptive nicknames, or ban-evading alt accounts.',
        detail:
          'Your Discord handle and server rank reflect your official standing in the MafiaRegistry ledger.',
      },
      {
        id: 'voice',
        title: 'Voice Lounge Etiquette',
        summary: 'Keep microphones clear and respect active speakers.',
        detail:
          'Avoid intentional mic distortion, loud soundboard spam, or channel hopping to disrupt ongoing calls.',
      },
      {
        id: 'terms',
        title: 'Discord Guidelines & Staff Word',
        summary: 'Follow Discord Terms of Service and moderator instructions at all times.',
        detail:
          'Moderators and owners enforce the spirit of the rules. Open a ticket or DM leadership for appeals.',
      },
    ],
  },
  ar: {
    title: 'MafiaRegistry',
    subtitle: 'السجل الرسمي للعائلة',
    clickToOpen: 'اسحب للأسفل أو مرّر أو اضغط لفتح المخطوطة',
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
    tabRoster: 'الأعضاء',
    tabTopActive: 'الأكثر تفاعلاً',
    tabRules: 'القوانين',
    serverTimerKicker: 'عمر السيرفر المباشر',
    serverFoundedPrefix: 'تأسس',
    timerUnits: {
      days: 'يوم',
      hours: 'ساعة',
      minutes: 'دقيقة',
      seconds: 'ثانية',
    },
    timerSoundOn: 'صوت العداد مفعل',
    timerSoundOff: 'صوت العداد مكتوم',
    wheelOpenHint: 'واصل التمرير للأسفل لفتح المخطوطة',
    resizeHint: 'اسحب الحواف لتغيير العرض أو الزوايا للتكبير',
    resetSizeLabel: 'الحجم الافتراضي',
    topActiveHeading: 'الأكثر تفاعلاً اليوم',
    topActiveSubheading: 'إحصائيات الرسائل والتفاعل اليومي في السيرفر منذ بداية اليوم.',
    totalMsgsTodayLabel: 'رسائل اليوم',
    activeSendersLabel: 'المتفاعلون اليوم',
    onlineNowLabel: 'متصل الآن',
    msgsTodayCount: (count) => `${count} رسالة اليوم`,
    msgsWeekCount: (count) => `${count} هذا الأسبوع`,
    voiceMinsToday: (mins) => `${mins} د صوتي`,
    activeJustNow: 'نشط الآن',
    activeMinsAgo: (mins) => `نشط منذ ${mins} د`,
    activeHoursAgo: (hours) => `نشط منذ ${hours} س`,
    noMessageStatsTitle: 'إحصائيات الرسائل اليومية بانتظار مزامنة السجل',
    noMessageStatsHint:
      'فعّل صلاحية قراءة الرسائل للبوت أو أرسل عدد الرسائل اليومية عبر /api/discord/sync لعرض الترتيب المباشر.',
    inductedRosterHeading: 'ترتيب الأعضاء والمنضمين حديثاً',
    rulesHeading: 'ميثاق وقوانين العائلة',
    rulesSubheading: 'الضوابط الرسمية المُلزمة لجميع الأعضاء والضيوف في ديسكورد.',
    copyRulesLabel: 'نسخ جميع القوانين',
    ruleClausePrefix: (num) => `البند ${String(num).padStart(2, '0')}`,
    rulesList: [
      {
        id: 'respect',
        title: 'احترام التسلسل وجميع الأعضاء',
        summary: 'يُمنع التنمر أو الإساءة أو الإهانات الشخصية أو إثارة الفتن.',
        detail:
          'الخلافات تُحلّ بأسلوب راقٍ، وأي استهداف عنصري أو شخصي يعرّض صاحبه للإجراء الفوري.',
      },
      {
        id: 'channels',
        title: 'الالتزام بموضوع القنوات ومنع السبام',
        summary: 'استخدم كل روم لغرضه المخصص وتجنب التكرار أو المنشن العشوائي أو الإعلانات.',
        detail:
          'يُمنع إغراق الشات بالرسائل المتكررة أو نشر روابط سيرفرات أخرى بدون إذن الإدارة.',
      },
      {
        id: 'safety',
        title: 'منع المحتوى غير اللائق والروابط الضارة',
        summary: 'يُحظر تماماً نشر محتوى مخلّ أو دموي أو ملفات مشبوهة.',
        detail:
          'أي روابط تصيّد أو ملفات ضارة تؤدي إلى حظر دائم فوري حفاظاً على أمان الجميع.',
      },
      {
        id: 'privacy',
        title: 'حماية الخصوصية وسرية الأعضاء',
        summary: 'يُمنع تسريب المحادثات الخاصة أو المعلومات الشخصية.',
        detail:
          'نشر بيانات أي عضو أو تسجيل الرومات الصوتية دون موافقة صريحة مرفوض تماماً.',
      },
      {
        id: 'identity',
        title: 'حسابات حقيقية ومنع الانتحال',
        summary: 'يُمنع انتحال صفة الإدارة أو استخدام حسابات بديلة للالتفاف على العقوبات.',
        detail:
          'اسمك ورتبتك في ديسكورد يمثلان هويتك الرسمية في سجل العائلة.',
      },
      {
        id: 'voice',
        title: 'آداب القنوات الصوتية',
        summary: 'حافظ على هدوء المايك واحترم المتحدثين في الروم.',
        detail:
          'يُمنع الإزعاج المتعمد أو تشغيل المؤثرات الصوتية المزعجة لتعطيل الجلسات.',
      },
      {
        id: 'terms',
        title: 'الالتزام بأنظمة ديسكورد وقرارات الإدارة',
        summary: 'تطبق إرشادات ديسكورد الرسمية وتوجيهات المشرفين في كل الأوقات.',
        detail:
          'كلمة الإدارة والمالكين نهائية، ويمكن التواصل معهم باحترام لأي استفسار أو مراجعة.',
      },
    ],
  },
};

export function getCopy(lang: Language): CopyBundle {
  return COPY[lang];
}
