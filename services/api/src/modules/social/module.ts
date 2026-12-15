import {
  Body,
  Controller,
  Delete,
  Get,
  Injectable,
  Module,
  Param,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import {
  TelemetryIdentity,
  type TelemetryRequest,
} from '../../../telemetry/src/auth';
import { TelemetryDatabase as Database } from '../../../telemetry/src/database';
import { TelemetryError as ApiError } from '../../../telemetry/src/errors';
import { uuid } from '../../platform/contracts';
import { isValidBusinessDate } from '../checkins/domain/businessDate';

const BANNER_PRESETS = new Set([
  'aurora-obsidian',
  'laser-cobalt',
  'emerald-peak',
  'cyber-horizon',
  'sunset-focus',
]);

const REACTION_EMOJIS = new Set(['fire', 'clap', 'trophy', 'muscle']);
const FEED_KINDS = new Set([
  'checkin',
  'streak',
  'achievement',
  'challenge_created',
  'challenge_won',
  'challenge_progress',
]);

function generateFriendCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = randomBytes(6);
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += alphabet[bytes[i] % alphabet.length];
  }
  return `QC-${code}`;
}

function addDaysIso(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function cleanText(val: unknown, fallback = '', maxLen = 240): string {
  if (typeof val !== 'string') return fallback;
  return val.trim().slice(0, maxLen);
}

/** Accepts either inline base64 data:image URIs or sanitized HTTPS OIDC avatar URLs. */
function sanitizeAvatarInput(raw: unknown): string | null | undefined {
  if (raw === null) return null;
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (trimmed.startsWith('data:image/')) {
    return trimmed.slice(0, 350_000);
  }
  if (trimmed.length > 0 && trimmed.length <= 2048 && trimmed.startsWith('https://')) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' && parsed.host.length > 0 && !parsed.username && !parsed.password) {
        return trimmed;
      }
    } catch {
      return undefined;
    }
  }
  return undefined;
}

@Injectable()
export class SocialService {
  constructor(private readonly db: Database) {}

  private async ensureSocialProfile(ownerId: string) {
    const existing = await this.db.query(
      'SELECT * FROM social_profiles WHERE profile_id=$1',
      [ownerId],
    );
    if (existing.rowCount) return existing.rows[0];

    for (let attempt = 0; attempt < 6; attempt++) {
      const friendCode = generateFriendCode();
      try {
        const inserted = await this.db.query(
          `INSERT INTO social_profiles(profile_id, friend_code)
           VALUES($1, $2)
           ON CONFLICT (profile_id) DO UPDATE SET profile_id = EXCLUDED.profile_id
           RETURNING *`,
          [ownerId, friendCode],
        );
        return inserted.rows[0];
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code;
        if (code !== '23505') throw err;
      }
    }
    throw new ApiError(500, 'SOCIAL_PROFILE_PROVISION_FAILED');
  }

  private mapProfileCard(
    row: any,
    extra: {
      relation?: 'self' | 'none' | 'friend' | 'incoming' | 'outgoing';
      friendshipId?: string | null;
      sharedHabits?: any[];
      recentPosts?: any[];
      computedBestStreak?: number;
    } = {},
  ) {
    const badges = Array.isArray(row.showcase_badges) ? row.showcase_badges : [];
    const unlocked = Array.isArray(row.unlocked_badges)
      ? row.unlocked_badges
      : badges;
    return {
      id: row.profile_id,
      friendCode: row.friend_code,
      displayName: row.display_name || 'Usuario Quantify',
      bio: row.bio || 'Construyendo hábitos sostenibles un día a la vez.',
      occupation: row.occupation || '',
      institution: row.institution || '',
      avatarDataUrl: row.avatar_data_url ?? null,
      bannerPreset: row.banner_preset || 'aurora-obsidian',
      bannerCustomUrl: row.banner_custom_url ?? null,
      showcaseBadges: badges.slice(0, 4).map((b: any) => ({
        id: String(b?.id || ''),
        title: String(b?.title || ''),
        icon: String(b?.icon || 'confirmado'),
      })),
      unlockedBadges: unlocked.slice(0, 40).map((b: any) => ({
        id: String(b?.id || ''),
        title: String(b?.title || ''),
        icon: String(b?.icon || 'confirmado'),
      })),
      level: Number(row.level || 1),
      xp: Number(row.xp || 0),
      achievementsCount: Math.max(
        Number(row.achievements_count || 0),
        unlocked.length,
      ),
      bestStreak: Math.max(
        Number(row.best_streak || 0),
        extra.computedBestStreak ?? 0,
      ),
      ...(extra.relation ? { relation: extra.relation } : {}),
      ...(extra.friendshipId !== undefined
        ? { friendshipId: extra.friendshipId }
        : {}),
      ...(extra.sharedHabits ? { sharedHabits: extra.sharedHabits } : {}),
      ...(extra.recentPosts ? { recentPosts: extra.recentPosts } : {}),
    };
  }

  private async getAcceptedFriendIds(ownerId: string): Promise<string[]> {
    const res = await this.db.query(
      `SELECT CASE WHEN requester_id=$1 THEN addressee_id ELSE requester_id END AS friend_id
       FROM friendships
       WHERE status='accepted' AND (requester_id=$1 OR addressee_id=$1)`,
      [ownerId],
    );
    return res.rows.map((r: any) => r.friend_id as string);
  }

  private async getRelationship(ownerId: string, targetId: string) {
    if (ownerId === targetId) {
      return { relation: 'self' as const, friendshipId: null };
    }
    const res = await this.db.query(
      `SELECT id, requester_id, addressee_id, status
       FROM friendships
       WHERE (requester_id=$1 AND addressee_id=$2)
          OR (requester_id=$2 AND addressee_id=$1)`,
      [ownerId, targetId],
    );
    if (!res.rowCount) return { relation: 'none' as const, friendshipId: null };
    const row = res.rows[0];
    if (row.status === 'accepted') {
      return { relation: 'friend' as const, friendshipId: row.id as string };
    }
    if (row.status === 'pending') {
      return {
        relation:
          row.requester_id === ownerId
            ? ('outgoing' as const)
            : ('incoming' as const),
        friendshipId: row.id as string,
      };
    }
    return { relation: 'none' as const, friendshipId: null };
  }

  private async getSharedHabitsForUser(targetId: string) {
    const res = await this.db.query(
      `SELECT h.id, h.name, h.target_value, h.unit, h.status, h.time_zone,
              COALESCE((
                SELECT c.value FROM check_ins c
                WHERE c.habit_id = h.id
                  AND c.business_date = (CURRENT_TIMESTAMP AT TIME ZONE COALESCE(NULLIF(h.time_zone, ''), 'America/Mexico_City'))::date
                LIMIT 1
              ), 0) AS value_today,
              (
                SELECT COUNT(*)::int FROM check_ins c
                WHERE c.habit_id = h.id AND c.progress_status = 'completed'
                  AND c.business_date >= (CURRENT_TIMESTAMP AT TIME ZONE COALESCE(NULLIF(h.time_zone, ''), 'America/Mexico_City'))::date - 30
              ) AS completed_recent
       FROM habits h
       INNER JOIN habit_sharing_prefs p ON p.habit_id = h.id
       WHERE h.owner_id = $1 AND p.shared_with_friends = true AND h.status <> 'archived'
       ORDER BY h.created_at DESC
       LIMIT 16`,
      [targetId],
    );
    return res.rows.map((r: any) => ({
      id: r.id,
      name: r.name,
      targetValue: Number(r.target_value),
      unit: r.unit,
      status: r.status,
      valueToday: Number(r.value_today || 0),
      currentStreak: Number(r.completed_recent || 0),
    }));
  }

  private async getDbCompletedDaysCount(targetId: string): Promise<number> {
    const res = await this.db.query(
      `SELECT COUNT(DISTINCT business_date)::int AS days
       FROM check_ins
       WHERE owner_id = $1 AND progress_status = 'completed'`,
      [targetId],
    );
    return Number(res.rows[0]?.days || 0);
  }

  async updateProfile(ownerId: string, body: Record<string, unknown>) {
    await this.ensureSocialProfile(ownerId);

    const displayName = cleanText(body.displayName, '', 80);
    const bio = cleanText(body.bio, '', 240);
    const occupation = cleanText(body.occupation, '', 100);
    const institution = cleanText(body.institution, '', 100);
    const emailLookup = cleanText(body.emailLookup, '', 160).toLowerCase();
    const bannerPreset =
      typeof body.bannerPreset === 'string' && BANNER_PRESETS.has(body.bannerPreset)
        ? body.bannerPreset
        : undefined;
    const avatarDataUrl = sanitizeAvatarInput(body.avatarDataUrl);
    const bannerCustomUrl =
      body.bannerCustomUrl === null
        ? null
        : typeof body.bannerCustomUrl === 'string' && body.bannerCustomUrl.startsWith('data:image/')
          ? body.bannerCustomUrl.slice(0, 450_000)
          : undefined;

    let showcaseBadgesJson: string | undefined;
    if (Array.isArray(body.showcaseBadges)) {
      const cleaned = body.showcaseBadges
        .slice(0, 4)
        .filter((b) => b && typeof b === 'object')
        .map((b: any) => ({
          id: cleanText(b.id, '', 60),
          title: cleanText(b.title, '', 80),
          icon: cleanText(b.icon, 'confirmado', 32),
        }))
        .filter((b) => b.id && b.title);
      showcaseBadgesJson = JSON.stringify(cleaned);
    }

    let unlockedBadgesJson: string | undefined;
    if (Array.isArray(body.unlockedBadges)) {
      const cleanedUnlocked = body.unlockedBadges
        .slice(0, 40)
        .filter((b) => b && typeof b === 'object')
        .map((b: any) => ({
          id: cleanText(b.id, '', 60),
          title: cleanText(b.title, '', 80),
          icon: cleanText(b.icon, 'confirmado', 32),
        }))
        .filter((b) => b.id && b.title);
      unlockedBadgesJson = JSON.stringify(cleanedUnlocked);
    }

    const level =
      typeof body.level === 'number' && Number.isFinite(body.level) && body.level >= 1
        ? Math.floor(body.level)
        : undefined;
    const rawXp = typeof body.xp === 'number' ? body.xp : body.xpTotal;
    const xp =
      typeof rawXp === 'number' && Number.isFinite(rawXp) && rawXp >= 0
        ? Math.floor(rawXp)
        : undefined;
    const achievementsCount =
      typeof body.achievementsCount === 'number' &&
      Number.isFinite(body.achievementsCount) &&
      body.achievementsCount >= 0
        ? Math.floor(body.achievementsCount)
        : undefined;
    const bestStreak =
      typeof body.bestStreak === 'number' &&
      Number.isFinite(body.bestStreak) &&
      body.bestStreak >= 0
        ? Math.floor(body.bestStreak)
        : undefined;

    const updated = await this.db.query(
      `UPDATE social_profiles
       SET display_name = COALESCE(NULLIF($2, ''), display_name),
           bio = CASE WHEN $3::text IS NOT NULL THEN $3 ELSE bio END,
           occupation = CASE WHEN $4::text IS NOT NULL THEN $4 ELSE occupation END,
           institution = CASE WHEN $5::text IS NOT NULL THEN $5 ELSE institution END,
           email_lookup = COALESCE(NULLIF($6, ''), email_lookup),
           banner_preset = COALESCE($7, banner_preset),
           avatar_data_url = CASE WHEN $8::boolean THEN $9 ELSE avatar_data_url END,
           banner_custom_url = CASE WHEN $10::boolean THEN $11 ELSE banner_custom_url END,
           showcase_badges = COALESCE($12::jsonb, showcase_badges),
           level = COALESCE($13, level),
           xp = COALESCE($14, xp),
           achievements_count = COALESCE($15, achievements_count),
           best_streak = GREATEST(best_streak, COALESCE($16, 0)),
           unlocked_badges = COALESCE($17::jsonb, unlocked_badges),
           updated_at = now()
       WHERE profile_id = $1
       RETURNING *`,
      [
        ownerId,
        displayName,
        typeof body.bio === 'string' ? bio : null,
        typeof body.occupation === 'string' ? occupation : null,
        typeof body.institution === 'string' ? institution : null,
        emailLookup,
        bannerPreset ?? null,
        avatarDataUrl !== undefined,
        avatarDataUrl ?? null,
        bannerCustomUrl !== undefined,
        bannerCustomUrl ?? null,
        showcaseBadgesJson ?? null,
        level ?? null,
        xp ?? null,
        achievementsCount ?? null,
        bestStreak ?? null,
        unlockedBadgesJson ?? null,
      ],
    );

    const sharedHabits = await this.getSharedHabitsForUser(ownerId);
    return this.mapProfileCard(updated.rows[0], { relation: 'self', sharedHabits });
  }

  async searchUsers(ownerId: string, rawQuery: unknown) {
    await this.ensureSocialProfile(ownerId);
    const q = cleanText(rawQuery, '', 80);
    if (q.length < 2) return { items: [] };

    const codeNormalized = q.toUpperCase();
    const emailNormalized = q.toLowerCase();
    const namePattern = `%${q.toLowerCase()}%`;

    const res = await this.db.query(
      `SELECT sp.*
       FROM social_profiles sp
       INNER JOIN profiles p ON p.id = sp.profile_id
       WHERE p.status = 'active'
         AND sp.profile_id <> $1
         AND (
           upper(sp.friend_code) = $2
           OR lower(sp.email_lookup) = $3
           OR (sp.email_lookup <> '' AND lower(sp.email_lookup) LIKE $4)
           OR lower(sp.display_name) LIKE $4
         )
       ORDER BY
         CASE
           WHEN upper(sp.friend_code) = $2 THEN 0
           WHEN lower(sp.email_lookup) = $3 THEN 1
           ELSE 2
         END,
         sp.updated_at DESC
       LIMIT 20`,
      [ownerId, codeNormalized, emailNormalized, namePattern],
    );

    const items = await Promise.all(
      res.rows.map(async (row: any) => {
        const rel = await this.getRelationship(ownerId, row.profile_id);
        return this.mapProfileCard(row, rel);
      }),
    );

    return { items };
  }

  async getUserProfile(ownerId: string, rawTargetId: string) {
    await this.ensureSocialProfile(ownerId);
    const targetId = uuid(rawTargetId);
    const res = await this.db.query(
      `SELECT sp.*
       FROM social_profiles sp
       INNER JOIN profiles p ON p.id = sp.profile_id
       WHERE sp.profile_id = $1 AND p.status = 'active'`,
      [targetId],
    );
    if (!res.rowCount) throw new ApiError(404, 'SOCIAL_USER_NOT_FOUND');

    const rel = await this.getRelationship(ownerId, targetId);
    const canSeeActivity = rel.relation === 'self' || rel.relation === 'friend';
    const [sharedHabits, recentPosts, dbCompletedDays] = await Promise.all([
      canSeeActivity ? this.getSharedHabitsForUser(targetId) : Promise.resolve([]),
      canSeeActivity
        ? this.listFeedForAuthor(ownerId, targetId, 12)
        : Promise.resolve([]),
      this.getDbCompletedDaysCount(targetId),
    ]);
    return this.mapProfileCard(res.rows[0], {
      ...rel,
      sharedHabits,
      recentPosts,
      computedBestStreak: dbCompletedDays,
    });
  }

  async sendFriendRequest(ownerId: string, body: Record<string, unknown>) {
    const me = await this.ensureSocialProfile(ownerId);
    let targetId: string | undefined;

    if (typeof body.targetId === 'string' && body.targetId.trim()) {
      targetId = uuid(body.targetId);
    } else if (typeof body.friendCode === 'string' && body.friendCode.trim()) {
      const code = body.friendCode.trim();
      const found = await this.db.query(
        `SELECT profile_id FROM social_profiles
         WHERE upper(friend_code) = $1
            OR (email_lookup <> '' AND lower(email_lookup) = $2)`,
        [code.toUpperCase(), code.toLowerCase()],
      );
      if (!found.rowCount) throw new ApiError(404, 'FRIEND_CODE_NOT_FOUND');
      targetId = found.rows[0].profile_id;
    } else if (typeof body.query === 'string' && body.query.trim()) {
      const q = body.query.trim();
      const found = await this.db.query(
        `SELECT profile_id FROM social_profiles
         WHERE upper(friend_code) = $1
            OR (email_lookup <> '' AND lower(email_lookup) = $2)`,
        [q.toUpperCase(), q.toLowerCase()],
      );
      if (!found.rowCount) throw new ApiError(404, 'FRIEND_CODE_NOT_FOUND');
      targetId = found.rows[0].profile_id;
    } else {
      throw new ApiError(400, 'TARGET_USER_OR_CODE_REQUIRED');
    }

    if (targetId === ownerId) {
      throw new ApiError(422, 'CANNOT_ADD_SELF_AS_FRIEND');
    }

    const targetRes = await this.db.query(
      `SELECT sp.*
       FROM social_profiles sp
       INNER JOIN profiles p ON p.id = sp.profile_id
       WHERE sp.profile_id = $1 AND p.status = 'active'`,
      [targetId],
    );
    if (!targetRes.rowCount) throw new ApiError(404, 'SOCIAL_USER_NOT_FOUND');

    const existing = await this.db.query(
      `SELECT * FROM friendships
       WHERE (requester_id=$1 AND addressee_id=$2)
          OR (requester_id=$2 AND addressee_id=$1)`,
      [ownerId, targetId],
    );

    let row;
    if (existing.rowCount) {
      const prev = existing.rows[0];
      if (prev.status === 'accepted') {
        row = prev;
      } else if (prev.status === 'pending' && prev.addressee_id === ownerId) {
        // Mutual request: auto-accept immediately
        const accepted = await this.db.query(
          `UPDATE friendships
           SET status = 'accepted', responded_at = now()
           WHERE id = $1
           RETURNING *`,
          [prev.id],
        );
        row = accepted.rows[0];
      } else if (prev.status === 'pending') {
        row = prev;
      } else {
        const reopened = await this.db.query(
          `UPDATE friendships
           SET requester_id = $2, addressee_id = $3, status = 'pending', responded_at = NULL, created_at = now()
           WHERE id = $1
           RETURNING *`,
          [prev.id, ownerId, targetId],
        );
        row = reopened.rows[0];
      }
    } else {
      const created = await this.db.query(
        `INSERT INTO friendships(requester_id, addressee_id, status)
         VALUES($1, $2, 'pending')
         RETURNING *`,
        [ownerId, targetId],
      );
      row = created.rows[0];
    }

    if (row.status === 'accepted') {
      await this.db.query(
        `INSERT INTO social_nudges(sender_id, recipient_id, message)
         VALUES($1, $2, $3)`,
        [
          ownerId,
          targetId,
          `${me.display_name || 'Un amigo'} aceptó conectar contigo en Quantify Core.`,
        ],
      );
    }

    return {
      id: row.id,
      status: row.status,
      targetId,
    };
  }

  async respondFriendRequest(
    ownerId: string,
    rawRequestId: string,
    body: Record<string, unknown>,
  ) {
    const requestId = uuid(rawRequestId);
    const action = body.action;
    if (action !== 'accept' && action !== 'decline' && action !== 'cancel') {
      throw new ApiError(400, 'INVALID_FRIENDSHIP_ACTION');
    }

    const res = await this.db.query('SELECT * FROM friendships WHERE id=$1', [
      requestId,
    ]);
    if (!res.rowCount) throw new ApiError(404, 'FRIEND_REQUEST_NOT_FOUND');
    const row = res.rows[0];

    if (action === 'cancel') {
      if (row.requester_id !== ownerId) {
        throw new ApiError(403, 'FORBIDDEN_FRIEND_REQUEST');
      }
      await this.db.query('DELETE FROM friendships WHERE id=$1', [requestId]);
      return { id: requestId, status: 'cancelled' };
    }

    if (row.addressee_id !== ownerId) {
      throw new ApiError(403, 'FORBIDDEN_FRIEND_REQUEST');
    }
    const nextStatus = action === 'accept' ? 'accepted' : 'declined';
    const updated = await this.db.query(
      `UPDATE friendships SET status=$2, responded_at=now() WHERE id=$1 RETURNING *`,
      [requestId, nextStatus],
    );
    return { id: updated.rows[0].id, status: updated.rows[0].status };
  }

  async removeFriend(ownerId: string, rawFriendId: string) {
    const friendId = uuid(rawFriendId);
    await this.db.query(
      `DELETE FROM friendships
       WHERE (requester_id=$1 AND addressee_id=$2)
          OR (requester_id=$2 AND addressee_id=$1)`,
      [ownerId, friendId],
    );
    return { ok: true };
  }

  async setHabitSharing(
    ownerId: string,
    rawHabitId: string,
    body: Record<string, unknown>,
  ) {
    const habitId = uuid(rawHabitId);
    const owned = await this.db.query(
      'SELECT id FROM habits WHERE id=$1 AND owner_id=$2',
      [habitId, ownerId],
    );
    if (!owned.rowCount) throw new ApiError(404, 'HABIT_NOT_FOUND');

    const shared = Boolean(body.shared);
    await this.db.query(
      `INSERT INTO habit_sharing_prefs(habit_id, owner_id, shared_with_friends, updated_at)
       VALUES($1, $2, $3, now())
       ON CONFLICT (habit_id) DO UPDATE
       SET shared_with_friends = EXCLUDED.shared_with_friends, updated_at = now()`,
      [habitId, ownerId, shared],
    );
    return this.getHabitSharing(ownerId);
  }

  async getHabitSharing(ownerId: string) {
    const res = await this.db.query(
      `SELECT habit_id FROM habit_sharing_prefs WHERE owner_id=$1 AND shared_with_friends=true`,
      [ownerId],
    );
    return { sharedHabitIds: res.rows.map((r: any) => r.habit_id as string) };
  }

  async createChallenge(ownerId: string, body: Record<string, unknown>) {
    const me = await this.ensureSocialProfile(ownerId);
    const title = cleanText(body.title, '', 80);
    const description = cleanText(body.description, '', 240);
    const habitName = cleanText(body.habitName, '', 60);
    const unit = cleanText(body.unit, 'sesión', 40) || 'sesión';
    const targetValue = Number(body.targetValue);
    const durationDays = Number(body.durationDays ?? 7);
    const rawInvitees = Array.isArray(body.inviteeIds) ? body.inviteeIds : [];

    if (title.length < 3 || habitName.length < 2) {
      throw new ApiError(422, 'INVALID_CHALLENGE_TITLE');
    }
    if (!Number.isFinite(targetValue) || targetValue <= 0) {
      throw new ApiError(422, 'INVALID_CHALLENGE_TARGET');
    }
    if (!Number.isInteger(durationDays) || durationDays < 1 || durationDays > 90) {
      throw new ApiError(422, 'INVALID_CHALLENGE_DURATION');
    }

    const acceptedFriends = new Set(await this.getAcceptedFriendIds(ownerId));
    const inviteeIds: string[] = [];
    for (const rawId of rawInvitees) {
      const id = uuid(rawId);
      if (!acceptedFriends.has(id)) {
        throw new ApiError(403, 'CHALLENGE_INVITEE_NOT_FRIEND');
      }
      if (!inviteeIds.includes(id)) inviteeIds.push(id);
    }

    const startDate = new Date().toISOString().slice(0, 10);
    const endDate = addDaysIso(startDate, durationDays - 1);

    const created = await this.db.query(
      `INSERT INTO habit_challenges(creator_id, title, description, habit_name, target_value, unit, duration_days, start_date, end_date)
       VALUES($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        ownerId,
        title,
        description,
        habitName,
        targetValue,
        unit,
        durationDays,
        startDate,
        endDate,
      ],
    );
    const challenge = created.rows[0];

    await this.db.query(
      `INSERT INTO challenge_participants(challenge_id, profile_id, status)
       VALUES($1, $2, 'accepted')`,
      [challenge.id, ownerId],
    );

    for (const friendId of inviteeIds) {
      await this.db.query(
        `INSERT INTO challenge_participants(challenge_id, profile_id, status)
         VALUES($1, $2, 'invited')
         ON CONFLICT DO NOTHING`,
        [challenge.id, friendId],
      );
    }

    await this.db.query(
      `INSERT INTO social_feed_posts(author_id, kind, title, body, habit_name, metric_label)
       VALUES($1, 'challenge_created', $2, $3, $4, $5)`,
      [
        ownerId,
        `Nuevo reto: ${title}`,
        description ||
          `${me.display_name || 'Alguien'} lanzó un reto de ${targetValue} ${unit}/día por ${durationDays} días.`,
        habitName,
        `${targetValue} ${unit} · ${durationDays} días`,
      ],
    );

    return (await this.listChallengesForUser(ownerId)).find(
      (c) => c.id === challenge.id,
    );
  }

  async respondChallenge(
    ownerId: string,
    rawChallengeId: string,
    body: Record<string, unknown>,
  ) {
    const challengeId = uuid(rawChallengeId);
    const action = body.action;
    if (action !== 'accept' && action !== 'decline') {
      throw new ApiError(400, 'INVALID_CHALLENGE_ACTION');
    }
    const nextStatus = action === 'accept' ? 'accepted' : 'declined';
    const res = await this.db.query(
      `UPDATE challenge_participants
       SET status = $3, joined_at = now()
       WHERE challenge_id = $1 AND profile_id = $2
       RETURNING *`,
      [challengeId, ownerId, nextStatus],
    );
    if (!res.rowCount) throw new ApiError(404, 'CHALLENGE_PARTICIPANT_NOT_FOUND');
    return { challengeId, status: nextStatus };
  }

  async recordChallengeProgress(
    ownerId: string,
    rawChallengeId: string,
    body: Record<string, unknown>,
  ) {
    const me = await this.ensureSocialProfile(ownerId);
    const challengeId = uuid(rawChallengeId);
    const value = Number(body.value);
    const businessDate =
      typeof body.businessDate === 'string' && body.businessDate.trim()
        ? body.businessDate.trim()
        : new Date().toISOString().slice(0, 10);

    if (!Number.isFinite(value) || value < 0) {
      throw new ApiError(422, 'INVALID_PROGRESS_VALUE');
    }
    if (!isValidBusinessDate(businessDate)) {
      throw new ApiError(422, 'INVALID_BUSINESS_DATE');
    }

    const partRes = await this.db.query(
      `SELECT cp.*, hc.target_value, hc.duration_days, hc.title, hc.habit_name, hc.unit, hc.status AS challenge_status
       FROM challenge_participants cp
       INNER JOIN habit_challenges hc ON hc.id = cp.challenge_id
       WHERE cp.challenge_id = $1 AND cp.profile_id = $2`,
      [challengeId, ownerId],
    );
    if (!partRes.rowCount) {
      throw new ApiError(404, 'CHALLENGE_NOT_FOUND');
    }
    const pRow = partRes.rows[0];
    if (pRow.status !== 'accepted') {
      throw new ApiError(403, 'CHALLENGE_INVITE_NOT_ACCEPTED');
    }

    const completedToday = value >= Number(pRow.target_value);
    await this.db.query(
      `INSERT INTO challenge_daily_logs(challenge_id, profile_id, business_date, value, completed, updated_at)
       VALUES($1, $2, $3, $4, $5, now())
       ON CONFLICT (challenge_id, profile_id, business_date) DO UPDATE
       SET value = EXCLUDED.value, completed = EXCLUDED.completed, updated_at = now()`,
      [challengeId, ownerId, businessDate, value, completedToday],
    );

    const totalsRes = await this.db.query(
      `SELECT COUNT(*) FILTER (WHERE completed)::int AS completed_days,
              COALESCE(SUM(value), 0)::numeric(12,3) AS total_progress,
              MAX(business_date)::text AS last_date
       FROM challenge_daily_logs
       WHERE challenge_id = $1 AND profile_id = $2`,
      [challengeId, ownerId],
    );
    const totals = totalsRes.rows[0];

    await this.db.query(
      `UPDATE challenge_participants
       SET completed_days = $3, total_progress = $4, last_checkin_date = $5::date
       WHERE challenge_id = $1 AND profile_id = $2`,
      [
        challengeId,
        ownerId,
        totals.completed_days,
        totals.total_progress,
        totals.last_date,
      ],
    );

    const duration = Number(pRow.duration_days);
    if (totals.completed_days >= duration && pRow.challenge_status === 'active') {
      await this.db.query(
        `UPDATE habit_challenges SET status = 'completed' WHERE id = $1`,
        [challengeId],
      );
      await this.db.query(
        `INSERT INTO social_feed_posts(author_id, kind, title, body, habit_name, metric_label)
         VALUES($1, 'challenge_won', $2, $3, $4, $5)`,
        [
          ownerId,
          `¡Reto completado: ${pRow.title}!`,
          `${me.display_name || 'Un participante'} completó los ${duration} días del reto "${pRow.habit_name}".`,
          pRow.habit_name,
          `${totals.completed_days}/${duration} días · 🏆 Ganador`,
        ],
      );
    } else if (completedToday) {
      await this.db.query(
        `INSERT INTO social_feed_posts(author_id, kind, title, body, habit_name, metric_label)
         VALUES($1, 'challenge_progress', $2, $3, $4, $5)`,
        [
          ownerId,
          `Avance en reto: ${pRow.title}`,
          `${me.display_name || 'Un amigo'} cumplió la meta diaria (${value} ${pRow.unit}).`,
          pRow.habit_name,
          `${totals.completed_days}/${duration} días`,
        ],
      );
    }

    return (await this.listChallengesForUser(ownerId)).find(
      (c) => c.id === challengeId,
    );
  }

  async publishFeedPost(ownerId: string, body: Record<string, unknown>) {
    await this.ensureSocialProfile(ownerId);
    const kind =
      typeof body.kind === 'string' && FEED_KINDS.has(body.kind)
        ? body.kind
        : 'checkin';
    const title = cleanText(body.title, '', 120);
    if (!title) throw new ApiError(422, 'INVALID_FEED_TITLE');
    const note = cleanText(body.body, '', 320);
    const habitName = cleanText(body.habitName, '', 80) || null;
    const metricLabel = cleanText(body.metricLabel, '', 80) || null;
    const imageDataUrl =
      typeof body.imageDataUrl === 'string' &&
      body.imageDataUrl.startsWith('data:image/')
        ? body.imageDataUrl.slice(0, 350_000)
        : null;

    const inserted = await this.db.query(
      `INSERT INTO social_feed_posts(author_id, kind, title, body, habit_name, metric_label, image_data_url)
       VALUES($1, $2, $3, $4, $5, $6, $7)
       RETURNING id`,
      [ownerId, kind, title, note, habitName, metricLabel, imageDataUrl],
    );
    const feed = await this.listFeedForNetwork(ownerId);
    return feed.find((p) => p.id === inserted.rows[0].id) ?? null;
  }

  async toggleReaction(
    ownerId: string,
    rawPostId: string,
    body: Record<string, unknown>,
  ) {
    const postId = uuid(rawPostId);
    const emoji = cleanText(body.emoji, '', 16);
    if (!REACTION_EMOJIS.has(emoji)) {
      throw new ApiError(400, 'INVALID_REACTION_EMOJI');
    }

    const post = await this.db.query(
      'SELECT author_id FROM social_feed_posts WHERE id=$1',
      [postId],
    );
    if (!post.rowCount) throw new ApiError(404, 'POST_NOT_FOUND');
    const authorId = post.rows[0].author_id as string;
    const friends = await this.getAcceptedFriendIds(ownerId);
    if (authorId !== ownerId && !friends.includes(authorId)) {
      throw new ApiError(403, 'FORBIDDEN_POST_ACCESS');
    }

    const existing = await this.db.query(
      'SELECT emoji FROM social_post_reactions WHERE post_id=$1 AND reactor_id=$2',
      [postId, ownerId],
    );
    if (existing.rowCount && existing.rows[0].emoji === emoji) {
      await this.db.query(
        'DELETE FROM social_post_reactions WHERE post_id=$1 AND reactor_id=$2',
        [postId, ownerId],
      );
      return { postId, emoji: null };
    }

    await this.db.query(
      `INSERT INTO social_post_reactions(post_id, reactor_id, emoji, created_at)
       VALUES($1, $2, $3, now())
       ON CONFLICT (post_id, reactor_id) DO UPDATE
       SET emoji = EXCLUDED.emoji, created_at = now()`,
      [postId, ownerId, emoji],
    );
    return { postId, emoji };
  }

  async addComment(
    ownerId: string,
    rawPostId: string,
    body: Record<string, unknown>,
  ) {
    const me = await this.ensureSocialProfile(ownerId);
    const postId = uuid(rawPostId);
    const text = cleanText(body.body, '', 280);
    if (!text) throw new ApiError(422, 'EMPTY_COMMENT');

    const post = await this.db.query(
      'SELECT author_id FROM social_feed_posts WHERE id=$1',
      [postId],
    );
    if (!post.rowCount) throw new ApiError(404, 'POST_NOT_FOUND');
    const authorId = post.rows[0].author_id as string;
    const friends = await this.getAcceptedFriendIds(ownerId);
    if (authorId !== ownerId && !friends.includes(authorId)) {
      throw new ApiError(403, 'FORBIDDEN_POST_ACCESS');
    }

    const res = await this.db.query(
      `INSERT INTO social_post_comments(post_id, author_id, body)
       VALUES($1, $2, $3)
       RETURNING id, post_id, author_id, body, created_at`,
      [postId, ownerId, text],
    );
    const row = res.rows[0];
    return {
      id: row.id,
      postId: row.post_id,
      authorId: row.author_id,
      authorName: me.display_name || 'Usuario Quantify',
      authorAvatarDataUrl: me.avatar_data_url ?? null,
      body: row.body,
      createdAt: new Date(row.created_at).toISOString(),
    };
  }

  async sendNudge(ownerId: string, body: Record<string, unknown>) {
    const me = await this.ensureSocialProfile(ownerId);
    const recipientId = uuid(body.recipientId);
    if (recipientId === ownerId) {
      throw new ApiError(422, 'CANNOT_NUDGE_SELF');
    }
    const friends = await this.getAcceptedFriendIds(ownerId);
    if (!friends.includes(recipientId)) {
      throw new ApiError(403, 'NUDGE_REQUIRES_FRIENDSHIP');
    }
    const challengeId =
      typeof body.challengeId === 'string' && body.challengeId.trim()
        ? uuid(body.challengeId)
        : null;
    const message =
      cleanText(body.message, '', 200) ||
      `¡Tú puedes! ${me.display_name || 'Tu amigo'} te envió ánimo para cumplir tu hábito hoy.`;

    const res = await this.db.query(
      `INSERT INTO social_nudges(sender_id, recipient_id, challenge_id, message)
       VALUES($1, $2, $3, $4)
       RETURNING *`,
      [ownerId, recipientId, challengeId, message],
    );
    const recProfile = await this.ensureSocialProfile(recipientId);
    return {
      id: res.rows[0].id,
      senderId: ownerId,
      senderName: me.display_name || 'Usuario Quantify',
      senderAvatarDataUrl: me.avatar_data_url ?? null,
      recipientId,
      recipientName: recProfile.display_name || 'Amigo',
      challengeId,
      message,
      createdAt: new Date(res.rows[0].created_at).toISOString(),
    };
  }

  private async listChallengesForUser(ownerId: string) {
    const res = await this.db.query(
      `SELECT hc.*, sp.display_name AS creator_name, my_p.status AS my_status
       FROM habit_challenges hc
       INNER JOIN challenge_participants my_p
         ON my_p.challenge_id = hc.id AND my_p.profile_id = $1
       INNER JOIN social_profiles sp ON sp.profile_id = hc.creator_id
       ORDER BY
         CASE WHEN hc.status = 'active' THEN 0 ELSE 1 END,
         hc.created_at DESC
       LIMIT 30`,
      [ownerId],
    );

    if (!res.rowCount) return [];
    const challengeIds = res.rows.map((r: any) => r.id as string);
    const participantsRes = await this.db.query(
      `SELECT cp.*, sp.display_name, sp.avatar_data_url, sp.friend_code, sp.level
       FROM challenge_participants cp
       INNER JOIN social_profiles sp ON sp.profile_id = cp.profile_id
       WHERE cp.challenge_id = ANY($1::uuid[])
       ORDER BY cp.completed_days DESC, cp.total_progress DESC, cp.joined_at ASC`,
      [challengeIds],
    );

    const byChallenge = new Map<string, any[]>();
    for (const row of participantsRes.rows) {
      const list = byChallenge.get(row.challenge_id) ?? [];
      list.push(row);
      byChallenge.set(row.challenge_id, list);
    }

    return res.rows.map((c: any) => {
      const duration = Number(c.duration_days);
      const parts = (byChallenge.get(c.id) ?? []).map((p: any) => {
        const completedDays = Number(p.completed_days || 0);
        const pct = Math.min(100, Math.round((completedDays / duration) * 100));
        return {
          profileId: p.profile_id,
          displayName: p.display_name || 'Usuario Quantify',
          avatarDataUrl: p.avatar_data_url ?? null,
          friendCode: p.friend_code,
          level: Number(p.level || 1),
          status: p.status,
          completedDays,
          totalProgress: Number(p.total_progress || 0),
          progressPct: pct,
          lastCheckInDate: p.last_checkin_date
            ? String(p.last_checkin_date).slice(0, 10)
            : null,
        };
      });
      const acceptedParts = parts.filter((p) => p.status === 'accepted');
      const winnerName =
        c.status === 'completed' && acceptedParts.length
          ? acceptedParts[0].displayName
          : null;
      return {
        id: c.id,
        creatorId: c.creator_id,
        creatorName: c.creator_name || 'Usuario Quantify',
        title: c.title,
        description: c.description || '',
        habitName: c.habit_name,
        targetValue: Number(c.target_value),
        unit: c.unit,
        durationDays: duration,
        startDate: String(c.start_date).slice(0, 10),
        endDate: String(c.end_date).slice(0, 10),
        status: c.status,
        myStatus: c.my_status,
        winnerName,
        participants: parts,
      };
    });
  }

  private async listFeedForNetwork(ownerId: string) {
    const friends = await this.getAcceptedFriendIds(ownerId);
    const networkIds = [ownerId, ...friends];
    return this.queryFeedPosts(ownerId, networkIds, 40);
  }

  private async listFeedForAuthor(
    viewerId: string,
    authorId: string,
    limit = 12,
  ) {
    return this.queryFeedPosts(viewerId, [authorId], limit);
  }

  private async queryFeedPosts(
    viewerId: string,
    authorIds: string[],
    limit: number,
  ) {
    const postsRes = await this.db.query(
      `SELECT fp.*, sp.display_name AS author_name, sp.avatar_data_url AS author_avatar,
              sp.banner_preset AS author_banner_preset, sp.level AS author_level
       FROM social_feed_posts fp
       INNER JOIN social_profiles sp ON sp.profile_id = fp.author_id
       WHERE fp.author_id = ANY($1::uuid[])
       ORDER BY fp.created_at DESC
       LIMIT $2`,
      [authorIds, limit],
    );
    if (!postsRes.rowCount) return [];

    const postIds = postsRes.rows.map((p: any) => p.id as string);
    const [reactRes, commentRes] = await Promise.all([
      this.db.query(
        'SELECT post_id, reactor_id, emoji FROM social_post_reactions WHERE post_id = ANY($1::uuid[])',
        [postIds],
      ),
      this.db.query(
        `SELECT c.*, sp.display_name AS author_name, sp.avatar_data_url AS author_avatar
         FROM social_post_comments c
         INNER JOIN social_profiles sp ON sp.profile_id = c.author_id
         WHERE c.post_id = ANY($1::uuid[])
         ORDER BY c.created_at ASC`,
        [postIds],
      ),
    ]);

    const reactionsMap = new Map<
      string,
      { counts: { fire: number; clap: number; trophy: number; muscle: number }; mine: string | null }
    >();
    for (const r of reactRes.rows) {
      const bucket = reactionsMap.get(r.post_id) ?? {
        counts: { fire: 0, clap: 0, trophy: 0, muscle: 0 },
        mine: null,
      };
      if (r.emoji in bucket.counts) {
        bucket.counts[r.emoji as keyof typeof bucket.counts] += 1;
      }
      if (r.reactor_id === viewerId) {
        bucket.mine = r.emoji;
      }
      reactionsMap.set(r.post_id, bucket);
    }

    const commentsMap = new Map<string, any[]>();
    for (const c of commentRes.rows) {
      const list = commentsMap.get(c.post_id) ?? [];
      list.push({
        id: c.id,
        postId: c.post_id,
        authorId: c.author_id,
        authorName: c.author_name || 'Usuario Quantify',
        authorAvatarDataUrl: c.author_avatar ?? null,
        body: c.body,
        createdAt: new Date(c.created_at).toISOString(),
      });
      commentsMap.set(c.post_id, list);
    }

    return postsRes.rows.map((p: any) => {
      const rState = reactionsMap.get(p.id) ?? {
        counts: { fire: 0, clap: 0, trophy: 0, muscle: 0 },
        mine: null,
      };
      return {
        id: p.id,
        authorId: p.author_id,
        authorName: p.author_name || 'Usuario Quantify',
        authorAvatarDataUrl: p.author_avatar ?? null,
        authorBannerPreset: p.author_banner_preset || 'aurora-obsidian',
        authorLevel: Number(p.author_level || 1),
        kind: p.kind,
        title: p.title,
        body: p.body || '',
        habitName: p.habit_name ?? null,
        metricLabel: p.metric_label ?? null,
        imageDataUrl: p.image_data_url ?? null,
        createdAt: new Date(p.created_at).toISOString(),
        reactionCounts: rState.counts,
        myReaction: rState.mine,
        comments: commentsMap.get(p.id) ?? [],
      };
    });
  }

  async getOverview(ownerId: string) {
    const meRow = await this.ensureSocialProfile(ownerId);
    const sharedHabits = await this.getSharedHabitsForUser(ownerId);
    const profile = this.mapProfileCard(meRow, {
      relation: 'self',
      sharedHabits,
    });

    const friendshipsRes = await this.db.query(
      `SELECT f.*,
              req.profile_id AS req_profile_id, req.friend_code AS req_code, req.display_name AS req_name,
              req.bio AS req_bio, req.occupation AS req_occ, req.institution AS req_inst,
              req.avatar_data_url AS req_avatar, req.banner_preset AS req_banner,
              req.banner_custom_url AS req_banner_custom, req.showcase_badges AS req_badges,
              req.unlocked_badges AS req_unlocked,
              req.level AS req_level, req.xp AS req_xp, req.achievements_count AS req_ach, req.best_streak AS req_streak,
              adr.profile_id AS adr_profile_id, adr.friend_code AS adr_code, adr.display_name AS adr_name,
              adr.bio AS adr_bio, adr.occupation AS adr_occ, adr.institution AS adr_inst,
              adr.avatar_data_url AS adr_avatar, adr.banner_preset AS adr_banner,
              adr.banner_custom_url AS adr_banner_custom, adr.showcase_badges AS adr_badges,
              adr.unlocked_badges AS adr_unlocked,
              adr.level AS adr_level, adr.xp AS adr_xp, adr.achievements_count AS adr_ach, adr.best_streak AS adr_streak
       FROM friendships f
       INNER JOIN social_profiles req ON req.profile_id = f.requester_id
       INNER JOIN social_profiles adr ON adr.profile_id = f.addressee_id
       WHERE f.requester_id = $1 OR f.addressee_id = $1
       ORDER BY f.created_at DESC`,
      [ownerId],
    );

    const friends: any[] = [];
    const incomingRequests: any[] = [];
    const outgoingRequests: any[] = [];

    for (const row of friendshipsRes.rows) {
      const isRequester = row.requester_id === ownerId;
      const peerRow = isRequester
        ? {
            profile_id: row.adr_profile_id,
            friend_code: row.adr_code,
            display_name: row.adr_name,
            bio: row.adr_bio,
            occupation: row.adr_occ,
            institution: row.adr_inst,
            avatar_data_url: row.adr_avatar,
            banner_preset: row.adr_banner,
            banner_custom_url: row.adr_banner_custom,
            showcase_badges: row.adr_badges,
            unlocked_badges: row.adr_unlocked,
            level: row.adr_level,
            xp: row.adr_xp,
            achievements_count: row.adr_ach,
            best_streak: row.adr_streak,
          }
        : {
            profile_id: row.req_profile_id,
            friend_code: row.req_code,
            display_name: row.req_name,
            bio: row.req_bio,
            occupation: row.req_occ,
            institution: row.req_inst,
            avatar_data_url: row.req_avatar,
            banner_preset: row.req_banner,
            banner_custom_url: row.req_banner_custom,
            showcase_badges: row.req_badges,
            unlocked_badges: row.req_unlocked,
            level: row.req_level,
            xp: row.req_xp,
            achievements_count: row.req_ach,
            best_streak: row.req_streak,
          };

      if (row.status === 'accepted') {
        const peerShared = await this.getSharedHabitsForUser(peerRow.profile_id);
        friends.push(
          this.mapProfileCard(peerRow, {
            relation: 'friend',
            friendshipId: row.id,
            sharedHabits: peerShared,
          }),
        );
      } else if (row.status === 'pending') {
        const item = {
          id: row.id,
          direction: isRequester ? ('outgoing' as const) : ('incoming' as const),
          status: row.status,
          createdAt: new Date(row.created_at).toISOString(),
          user: this.mapProfileCard(peerRow, {
            relation: isRequester ? 'outgoing' : 'incoming',
            friendshipId: row.id,
          }),
        };
        if (isRequester) outgoingRequests.push(item);
        else incomingRequests.push(item);
      }
    }

    const networkIds = [ownerId, ...friends.map((f) => f.id as string)];
    const lbRes = await this.db.query(
      `SELECT sp.profile_id, sp.display_name, sp.avatar_data_url, sp.friend_code,
              sp.level, sp.xp, sp.best_streak,
              (
                SELECT COUNT(*)::int FROM check_ins ci
                WHERE ci.owner_id = sp.profile_id
                  AND ci.progress_status = 'completed'
                  AND ci.business_date >= CURRENT_DATE - 6
              ) AS weekly_completed,
              (
                SELECT COUNT(*)::int FROM challenge_participants cp
                INNER JOIN habit_challenges hc ON hc.id = cp.challenge_id
                WHERE cp.profile_id = sp.profile_id
                  AND cp.status = 'accepted'
                  AND cp.completed_days >= hc.duration_days
              ) AS challenges_completed
       FROM social_profiles sp
       WHERE sp.profile_id = ANY($1::uuid[])`,
      [networkIds],
    );

    const leaderboard = lbRes.rows
      .map((r: any) => {
        const weeklyCompletedCount = Number(r.weekly_completed || 0);
        const challengesCompleted = Number(r.challenges_completed || 0);
        const bestStreak = Number(r.best_streak || 0);
        const level = Number(r.level || 1);
        const xp = Number(r.xp || 0);
        const score =
          weeklyCompletedCount * 25 +
          challengesCompleted * 50 +
          bestStreak * 15 +
          level * 10;
        return {
          rank: 0,
          profileId: r.profile_id,
          displayName: r.display_name || 'Usuario Quantify',
          avatarDataUrl: r.avatar_data_url ?? null,
          friendCode: r.friend_code,
          level,
          xp,
          bestStreak,
          weeklyCompletedCount,
          challengesCompleted,
          score,
          isSelf: r.profile_id === ownerId,
        };
      })
      .sort((a: any, b: any) => b.score - a.score || b.xp - a.xp)
      .map((entry: any, idx: number) => ({ ...entry, rank: idx + 1 }));

    const nudgesRes = await this.db.query(
      `SELECT n.*, s.display_name AS sender_name, s.avatar_data_url AS sender_avatar, r.display_name AS recipient_name
       FROM social_nudges n
       INNER JOIN social_profiles s ON s.profile_id = n.sender_id
       INNER JOIN social_profiles r ON r.profile_id = n.recipient_id
       WHERE n.recipient_id = $1 OR n.sender_id = $1
       ORDER BY n.created_at DESC
       LIMIT 20`,
      [ownerId],
    );

    const [challenges, feed, sharing] = await Promise.all([
      this.listChallengesForUser(ownerId),
      this.listFeedForNetwork(ownerId),
      this.getHabitSharing(ownerId),
    ]);

    return {
      profile,
      friends,
      incomingRequests,
      outgoingRequests,
      leaderboard,
      challenges,
      feed,
      nudges: nudgesRes.rows.map((n: any) => ({
        id: n.id,
        senderId: n.sender_id,
        senderName: n.sender_name || 'Amigo',
        senderAvatarDataUrl: n.sender_avatar ?? null,
        recipientId: n.recipient_id,
        recipientName: n.recipient_name || 'Usuario Quantify',
        challengeId: n.challenge_id ?? null,
        message: n.message,
        createdAt: new Date(n.created_at).toISOString(),
      })),
      sharedHabitIds: sharing.sharedHabitIds,
    };
  }
}

@Controller('social')
@UseGuards(TelemetryIdentity)
class SocialController {
  constructor(private readonly social: SocialService) {}

  @Get('overview')
  overview(@Req() req: TelemetryRequest) {
    return this.social.getOverview(req.telemetryOwner);
  }

  @Put('profile')
  updateProfile(
    @Req() req: TelemetryRequest,
    @Body() body: Record<string, unknown>,
  ) {
    return this.social.updateProfile(req.telemetryOwner, body || {});
  }

  @Get('users/search')
  search(@Req() req: TelemetryRequest, @Query('q') q?: string) {
    return this.social.searchUsers(req.telemetryOwner, q);
  }

  @Get('users/:id/profile')
  getUserProfile(@Req() req: TelemetryRequest, @Param('id') id: string) {
    return this.social.getUserProfile(req.telemetryOwner, id);
  }

  @Post('friends/requests')
  sendRequest(
    @Req() req: TelemetryRequest,
    @Body() body: Record<string, unknown>,
  ) {
    return this.social.sendFriendRequest(req.telemetryOwner, body || {});
  }

  @Post('friends/requests/:id/respond')
  respondRequest(
    @Req() req: TelemetryRequest,
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.social.respondFriendRequest(req.telemetryOwner, id, body || {});
  }

  @Delete('friends/:friendId')
  removeFriend(
    @Req() req: TelemetryRequest,
    @Param('friendId') friendId: string,
  ) {
    return this.social.removeFriend(req.telemetryOwner, friendId);
  }

  @Get('habits/sharing')
  getHabitSharing(@Req() req: TelemetryRequest) {
    return this.social.getHabitSharing(req.telemetryOwner);
  }

  @Put('habits/:habitId/share')
  setHabitSharing(
    @Req() req: TelemetryRequest,
    @Param('habitId') habitId: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.social.setHabitSharing(req.telemetryOwner, habitId, body || {});
  }

  @Post('challenges')
  createChallenge(
    @Req() req: TelemetryRequest,
    @Body() body: Record<string, unknown>,
  ) {
    return this.social.createChallenge(req.telemetryOwner, body || {});
  }

  @Post('challenges/:id/respond')
  respondChallenge(
    @Req() req: TelemetryRequest,
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.social.respondChallenge(req.telemetryOwner, id, body || {});
  }

  @Post('challenges/:id/progress')
  recordChallengeProgress(
    @Req() req: TelemetryRequest,
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.social.recordChallengeProgress(
      req.telemetryOwner,
      id,
      body || {},
    );
  }

  @Post('feed')
  publishFeed(
    @Req() req: TelemetryRequest,
    @Body() body: Record<string, unknown>,
  ) {
    return this.social.publishFeedPost(req.telemetryOwner, body || {});
  }

  @Post('feed/:postId/reactions')
  toggleReaction(
    @Req() req: TelemetryRequest,
    @Param('postId') postId: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.social.toggleReaction(req.telemetryOwner, postId, body || {});
  }

  @Post('feed/:postId/comments')
  addComment(
    @Req() req: TelemetryRequest,
    @Param('postId') postId: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.social.addComment(req.telemetryOwner, postId, body || {});
  }

  @Post('nudges')
  sendNudge(
    @Req() req: TelemetryRequest,
    @Body() body: Record<string, unknown>,
  ) {
    return this.social.sendNudge(req.telemetryOwner, body || {});
  }
}

@Module({
  controllers: [SocialController],
  providers: [SocialService],
})
export class SocialModule {}
