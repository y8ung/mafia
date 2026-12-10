export interface SyndicateMember {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  primaryRole: string;
  roles: string[];
  rankOrder: number;
  joinedAt: string | null;
  status: 'online' | 'idle' | 'dnd' | 'offline' | 'unknown';
  nickname: string | null;
  bio: string | null;
}

export interface RosterPayload {
  guildId: string | null;
  guildName: string;
  guildIconUrl: string | null;
  syncedAt: string | null;
  syncSource: 'discord_api' | 'bot_webhook' | 'none';
  inviteMemberCount?: number | null;
  inviteOnlineCount?: number | null;
  members: SyndicateMember[];
}
