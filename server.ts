import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import express from 'express';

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

interface DiscordRole {
  id: string;
  name: string;
  position: number;
  managed?: boolean;
}

interface DiscordUser {
  id: string;
  username: string;
  global_name?: string | null;
  avatar?: string | null;
  bot?: boolean;
}

interface DiscordMember {
  user?: DiscordUser;
  nick?: string | null;
  roles: string[];
  joined_at?: string | null;
  avatar?: string | null;
}

interface DiscordGuild {
  id: string;
  name: string;
  icon?: string | null;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const ROSTER_FILE = path.resolve(DATA_DIR, 'roster.json');
const PORT = Number(process.env.PORT) || 3000;
const DISCORD_INVITE_CODE = 'zFkbjJKj4';

let cachedInviteStats: {
  memberCount: number | null;
  onlineCount: number | null;
  fetchedAt: number;
} = { memberCount: null, onlineCount: null, fetchedAt: 0 };

async function getDiscordInviteCounts(): Promise<{
  memberCount: number | null;
  onlineCount: number | null;
}> {
  if (Date.now() - cachedInviteStats.fetchedAt < 60_000) {
    return {
      memberCount: cachedInviteStats.memberCount,
      onlineCount: cachedInviteStats.onlineCount,
    };
  }
  try {
    const res = await fetch(
      `https://discord.com/api/v10/invites/${DISCORD_INVITE_CODE}?with_counts=true`,
      { headers: { 'User-Agent': 'MafiaFamilyScroll/1.0' } },
    );
    if (res.ok) {
      const data = (await res.json()) as {
        approximate_member_count?: number;
        approximate_presence_count?: number;
      };
      cachedInviteStats = {
        memberCount:
          typeof data.approximate_member_count === 'number' ? data.approximate_member_count : null,
        onlineCount:
          typeof data.approximate_presence_count === 'number'
            ? data.approximate_presence_count
            : null,
        fetchedAt: Date.now(),
      };
    }
  } catch {
    // Non-fatal if invite lookup fails
  }
  return {
    memberCount: cachedInviteStats.memberCount,
    onlineCount: cachedInviteStats.onlineCount,
  };
}

const EMPTY_ROSTER: RosterPayload = {
  guildId: null,
  guildName: 'Mafia Family',
  guildIconUrl: null,
  syncedAt: null,
  syncSource: 'none',
  members: [],
};

function isValidSnowflake(value: string): boolean {
  return /^\d{17,20}$/.test(value);
}

function sanitizeAvatarUrl(raw: unknown): string | null {
  if (typeof raw !== 'string' || !raw.trim()) {
    return null;
  }
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:') {
      return null;
    }
    const allowedHosts = new Set(['cdn.discordapp.com', 'media.discordapp.net']);
    if (!allowedHosts.has(parsed.hostname)) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') {
    return '';
  }
  return raw.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

function timingSafeSecretEqual(provided: string, expected: string): boolean {
  const providedBuf = Buffer.from(provided, 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');
  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

async function readRoster(): Promise<RosterPayload> {
  try {
    const raw = await fs.readFile(ROSTER_FILE, 'utf8');
    const parsed = JSON.parse(raw) as RosterPayload;
    if (!parsed || !Array.isArray(parsed.members)) {
      return EMPTY_ROSTER;
    }
    return parsed;
  } catch {
    return EMPTY_ROSTER;
  }
}

async function writeRoster(roster: RosterPayload): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tempPath = path.resolve(DATA_DIR, `roster.${crypto.randomUUID()}.tmp`);
  if (!tempPath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid roster file path');
  }
  await fs.writeFile(tempPath, JSON.stringify(roster, null, 2), 'utf8');
  await fs.rename(tempPath, ROSTER_FILE);
}

function buildDiscordAvatarUrl(
  guildId: string,
  user: DiscordUser,
  guildMemberAvatar?: string | null,
): string | null {
  if (guildMemberAvatar) {
    const ext = guildMemberAvatar.startsWith('a_') ? 'gif' : 'png';
    return `https://cdn.discordapp.com/guilds/${guildId}/users/${user.id}/avatars/${guildMemberAvatar}.${ext}?size=256`;
  }
  if (user.avatar) {
    const ext = user.avatar.startsWith('a_') ? 'gif' : 'png';
    return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${ext}?size=256`;
  }
  return null;
}

async function fetchFromDiscordApi(): Promise<RosterPayload> {
  const token = process.env.DISCORD_BOT_TOKEN?.trim() ?? '';
  const guildId = process.env.DISCORD_GUILD_ID?.trim() ?? '';

  if (!token || !guildId) {
    throw new Error('DISCORD_BOT_TOKEN and DISCORD_GUILD_ID must be configured in server Secrets.');
  }
  if (!isValidSnowflake(guildId)) {
    throw new Error('DISCORD_GUILD_ID must be a valid numeric Discord server ID.');
  }

  const headers = {
    Authorization: `Bot ${token}`,
    'User-Agent': 'LaFamigliaRoster/1.0',
  };

  const [guildRes, rolesRes, membersRes] = await Promise.all([
    fetch(`https://discord.com/api/v10/guilds/${guildId}`, { headers }),
    fetch(`https://discord.com/api/v10/guilds/${guildId}/roles`, { headers }),
    fetch(`https://discord.com/api/v10/guilds/${guildId}/members?limit=1000`, { headers }),
  ]);

  if (!guildRes.ok) {
    const detail = await guildRes.text().catch(() => '');
    throw new Error(`Discord guild lookup failed (${guildRes.status}): ${detail.slice(0, 180)}`);
  }
  if (!rolesRes.ok) {
    throw new Error(`Discord roles lookup failed (${rolesRes.status}).`);
  }
  if (!membersRes.ok) {
    throw new Error(
      `Discord members lookup failed (${membersRes.status}). Ensure "Server Members Intent" is enabled for your bot in the Discord Developer Portal.`,
    );
  }

  const guild = (await guildRes.json()) as DiscordGuild;
  const roles = (await rolesRes.json()) as DiscordRole[];
  const rawMembers = (await membersRes.json()) as DiscordMember[];

  const roleMap = new Map<string, DiscordRole>();
  let maxPosition = 1;
  for (const role of roles) {
    roleMap.set(role.id, role);
    if (role.position > maxPosition) {
      maxPosition = role.position;
    }
  }

  const members: SyndicateMember[] = [];
  for (const entry of rawMembers) {
    if (!entry.user || entry.user.bot) {
      continue;
    }

    const memberRoles = entry.roles
      .map((roleId) => roleMap.get(roleId))
      .filter((r): r is DiscordRole => Boolean(r && r.name !== '@everyone'))
      .sort((a, b) => b.position - a.position);

    const highestRole = memberRoles[0];
    const displayName =
      sanitizeText(entry.nick, 64) ||
      sanitizeText(entry.user.global_name, 64) ||
      sanitizeText(entry.user.username, 64) ||
      'Unknown';

    members.push({
      id: entry.user.id,
      username: sanitizeText(entry.user.username, 64),
      displayName,
      avatarUrl: buildDiscordAvatarUrl(guildId, entry.user, entry.avatar),
      primaryRole: highestRole ? sanitizeText(highestRole.name, 48) : 'Associate',
      roles: memberRoles.map((r) => sanitizeText(r.name, 48)),
      rankOrder: highestRole ? maxPosition - highestRole.position + 1 : maxPosition + 1,
      joinedAt: entry.joined_at ?? null,
      status: 'unknown',
      nickname: entry.nick ? sanitizeText(entry.nick, 64) : null,
      bio: null,
    });
  }

  members.sort((a, b) => {
    if (a.rankOrder !== b.rankOrder) {
      return a.rankOrder - b.rankOrder;
    }
    return a.displayName.localeCompare(b.displayName);
  });

  const guildIconUrl = guild.icon
    ? `https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.png?size=256`
    : null;

  const roster: RosterPayload = {
    guildId: guild.id,
    guildName: sanitizeText(guild.name, 100) || 'La Famiglia',
    guildIconUrl,
    syncedAt: new Date().toISOString(),
    syncSource: 'discord_api',
    members,
  };

  await writeRoster(roster);
  return roster;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') return res.sendStatus(200);
    next();
  });

  app.use(express.json({ limit: '2mb' }));

  app.get('/api/discord/status', async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const roster = await readRoster();
    res.json({
      discordBotConfigured: Boolean(
        process.env.DISCORD_BOT_TOKEN?.trim() && process.env.DISCORD_GUILD_ID?.trim(),
      ),
      webhookSecretConfigured: Boolean(process.env.BOT_SYNC_SECRET?.trim()),
      guildName: roster.guildName,
      memberCount: roster.members.length,
      syncedAt: roster.syncedAt,
      syncSource: roster.syncSource,
    });
  });

  app.get('/api/members', async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      let roster = await readRoster();
      const canPullLive = Boolean(
        process.env.DISCORD_BOT_TOKEN?.trim() && process.env.DISCORD_GUILD_ID?.trim(),
      );
      const lastSyncMs = roster.syncedAt ? Date.parse(roster.syncedAt) : 0;
      const isStale = !lastSyncMs || Date.now() - lastSyncMs > 60_000;

      if (canPullLive && (roster.members.length === 0 || (roster.syncSource === 'discord_api' && isStale))) {
        try {
          roster = await fetchFromDiscordApi();
        } catch (pullError) {
          if (roster.members.length === 0) {
            throw pullError;
          }
        }
      }
      const inviteStats = await getDiscordInviteCounts();
      res.json({
        ...roster,
        inviteMemberCount: inviteStats.memberCount,
        inviteOnlineCount: inviteStats.onlineCount,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to load roster.';
      res.status(502).json({ error: message, ...EMPTY_ROSTER });
    }
  });

  app.post('/api/discord/pull', async (_req, res) => {
    try {
      const roster = await fetchFromDiscordApi();
      res.json(roster);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Discord sync failed.';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/discord/sync', async (req, res) => {
    const expectedSecret = process.env.BOT_SYNC_SECRET?.trim() ?? '';
    if (!expectedSecret) {
      res.status(503).json({
        error: 'BOT_SYNC_SECRET is not configured on the server. Add it in Secrets first.',
      });
      return;
    }

    const authHeader = req.headers.authorization ?? '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token || !timingSafeSecretEqual(token, expectedSecret)) {
      res.status(401).json({ error: 'Unauthorized bot sync token.' });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    if (!body || !Array.isArray(body.members)) {
      res.status(400).json({ error: 'Request body must include a members array.' });
      return;
    }

    const rawMembers = body.members.slice(0, 2000);
    const validStatuses = new Set(['online', 'idle', 'dnd', 'offline', 'unknown']);
    const members: SyndicateMember[] = [];

    for (const item of rawMembers) {
      if (!item || typeof item !== 'object') {
        continue;
      }
      const record = item as Record<string, unknown>;
      const id = sanitizeText(record.id, 32);
      const username = sanitizeText(record.username, 64);
      const displayName = sanitizeText(record.displayName ?? record.nickname ?? username, 64);
      if (!id || !displayName) {
        continue;
      }

      const rawRoles = Array.isArray(record.roles) ? record.roles : [];
      const roles = rawRoles
        .map((r) => sanitizeText(r, 48))
        .filter(Boolean)
        .slice(0, 20);

      const primaryRole =
        sanitizeText(record.primaryRole, 48) || roles[0] || 'Associate';
      const rankOrder =
        typeof record.rankOrder === 'number' && Number.isFinite(record.rankOrder)
          ? Math.max(1, Math.min(999, Math.round(record.rankOrder)))
          : 50;

      const rawStatus = typeof record.status === 'string' ? record.status.toLowerCase() : 'unknown';
      const status = (validStatuses.has(rawStatus) ? rawStatus : 'unknown') as SyndicateMember['status'];

      let joinedAt: string | null = null;
      if (typeof record.joinedAt === 'string' && !Number.isNaN(Date.parse(record.joinedAt))) {
        joinedAt = new Date(record.joinedAt).toISOString();
      }

      members.push({
        id,
        username: username || displayName.toLowerCase().replace(/\s+/g, '.'),
        displayName,
        avatarUrl: sanitizeAvatarUrl(record.avatarUrl),
        primaryRole,
        roles: roles.length > 0 ? roles : [primaryRole],
        rankOrder,
        joinedAt,
        status,
        nickname: sanitizeText(record.nickname, 64) || null,
        bio: sanitizeText(record.bio, 240) || null,
      });
    }

    members.sort((a, b) => {
      if (a.rankOrder !== b.rankOrder) {
        return a.rankOrder - b.rankOrder;
      }
      return a.displayName.localeCompare(b.displayName);
    });

    const guildId = sanitizeText(body.guildId, 32) || null;
    const roster: RosterPayload = {
      guildId: guildId && isValidSnowflake(guildId) ? guildId : null,
      guildName: sanitizeText(body.guildName, 100) || 'La Famiglia',
      guildIconUrl: sanitizeAvatarUrl(body.guildIconUrl),
      syncedAt: new Date().toISOString(),
      syncSource: 'bot_webhook',
      members,
    };

    await writeRoster(roster);
    res.json({ ok: true, count: members.length, syncedAt: roster.syncedAt });
  });

  const publicDir = path.resolve(process.cwd(), 'public');
  const distDir = path.resolve(process.cwd(), 'dist');

  const resolveRequestOrigin = (req: express.Request): string => {
    const rawProto = (req.headers['x-forwarded-proto'] as string | undefined)?.split(',')[0]?.trim();
    const proto = rawProto || req.protocol || 'https';
    const rawHost = (req.headers['x-forwarded-host'] as string | undefined)?.split(',')[0]?.trim();
    const host = rawHost || req.get('host') || '';
    const isLocalHost = !host || /^(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$/i.test(host);

    const configured = process.env.APP_URL?.trim();
    if (isLocalHost && configured && configured !== 'MY_APP_URL') {
      return configured.replace(/\/+$/, '');
    }
    return host ? `${proto}://${host}` : '';
  };

  const injectAbsoluteSocialMeta = (html: string, req: express.Request): string => {
    const origin = resolveRequestOrigin(req);
    if (!origin) {
      return html;
    }
    const reqPath = req.originalUrl.split('?')[0] || '/';
    const canonicalUrl = `${origin}${reqPath.startsWith('/') ? reqPath : `/${reqPath}`}`;
    const ogImageUrl = `${origin}/og-banner.jpg`;

    let updated = html
      .replace(/content="\.\/og-banner\.jpg"/g, `content="${ogImageUrl}"`)
      .replace(/"image":\s*"\.\/og-banner\.jpg"/g, `"image": "${ogImageUrl}"`)
      .replace(/href="(?:\.|\/mafia)?\/favicon\.svg"/g, `href="${origin}/favicon.svg"`)
      .replace(/href="(?:\.|\/mafia)?\/og-banner\.jpg"/g, `href="${ogImageUrl}"`)
      .replace(/<meta property="og:url" content="\.\/" \/>/g, `<meta property="og:url" content="${canonicalUrl}" />`);

    if (/<link rel="canonical"/i.test(updated)) {
      updated = updated.replace(
        /<link rel="canonical" href="[^"]*"\s*\/?>/i,
        `<link rel="canonical" href="${canonicalUrl}" />`,
      );
    } else {
      updated = updated.replace(
        /<\/head>/i,
        `    <link rel="canonical" href="${canonicalUrl}" />\n  </head>`,
      );
    }

    return updated;
  };

  const sendPublicOrDistAsset = (
    assetName: string,
    contentType: string,
    _req: express.Request,
    res: express.Response,
    next: express.NextFunction,
  ) => {
    const targetDir = process.env.NODE_ENV === 'production' ? distDir : publicDir;
    const filePath = path.resolve(targetDir, assetName);
    if (!filePath.startsWith(targetDir + path.sep)) {
      next();
      return;
    }
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(filePath, (err) => {
      if (err && !res.headersSent) {
        next();
      }
    });
  };

  app.get(['/og-banner.jpg', '/mafia/og-banner.jpg'], (req, res, next) =>
    sendPublicOrDistAsset('og-banner.jpg', 'image/jpeg', req, res, next),
  );
  app.get(['/favicon.svg', '/mafia/favicon.svg'], (req, res, next) =>
    sendPublicOrDistAsset('favicon.svg', 'image/svg+xml', req, res, next),
  );

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });

    app.get('*', async (req, res, next) => {
      const reqPath = req.path;
      const isViteOrApiPath =
        reqPath.startsWith('/api/') ||
        reqPath.startsWith('/@') ||
        reqPath.startsWith('/src/') ||
        reqPath.startsWith('/mafia/src/') ||
        reqPath.startsWith('/mafia/@') ||
        reqPath.startsWith('/node_modules/') ||
        Boolean(path.extname(reqPath));
      if (isViteOrApiPath) {
        next();
        return;
      }

      const ua = String(req.headers['user-agent'] ?? '');
      const isSocialCrawler =
        /bot|crawler|spider|discord|slack|twitter|facebook|whatsapp|telegram|imessage|applebot|preview/i.test(
          ua,
        );
      const acceptsHtml = req.headers.accept?.includes('text/html') ?? false;
      if (!acceptsHtml && !isSocialCrawler) {
        next();
        return;
      }

      try {
        const indexPath = path.resolve(process.cwd(), 'index.html');
        const rawHtml = await fs.readFile(indexPath, 'utf8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        const finalHtml = injectAbsoluteSocialMeta(transformed, req);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(finalHtml);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    app.use('/mafia', express.static(distDir, { index: false }));
    app.use(express.static(distDir, { index: false }));
    app.get('*', async (req, res, next) => {
      try {
        const rawHtml = await fs.readFile(path.resolve(distDir, 'index.html'), 'utf8');
        const finalHtml = injectAbsoluteSocialMeta(rawHtml, req);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(finalHtml);
      } catch (err) {
        next(err);
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
