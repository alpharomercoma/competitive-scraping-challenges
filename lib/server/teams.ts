import "server-only";
import { randomUUID } from "node:crypto";
import { redis } from "../redis";
import { signTeamToken, verifyTeamToken, bearerFrom, type TeamClaims } from "../tokens";

/**
 * Team registration + identity. A team gets a UUID and an HMAC-signed bearer
 * token used as the credential for every target site and for submissions.
 */

export type Team = { teamId: string; teamName: string; createdAt: number };

export async function createTeam(teamName: string): Promise<{ team: Team; token: string }> {
  const teamId = randomUUID();
  const team: Team = { teamId, teamName, createdAt: Date.now() };
  await redis.set(`team:${teamId}`, JSON.stringify(team));
  await redis.sadd("teams", teamId);
  const token = await signTeamToken({ teamId, teamName });
  return { team, token };
}

export async function getTeam(teamId: string): Promise<Team | null> {
  const raw = await redis.get<string>(`team:${teamId}`);
  if (!raw) return null;
  return typeof raw === "string" ? (JSON.parse(raw) as Team) : (raw as Team);
}

/** Verify a token string and confirm it maps to a registered team. */
export async function teamFromToken(token: string | null): Promise<TeamClaims | null> {
  if (!token) return null;
  const claims = await verifyTeamToken(token);
  if (!claims) return null;
  const exists = await redis.exists(`team:${claims.teamId}`);
  return exists ? claims : null;
}

/** Resolve the authenticated team from the Authorization header. */
export async function requireTeam(req: Request): Promise<TeamClaims | null> {
  return teamFromToken(bearerFrom(req));
}

/** Resolve from a bearer header OR the og_team cookie (for browser scrapers). */
export async function resolveTeam(
  req: Request,
  cookieToken?: string | null
): Promise<TeamClaims | null> {
  return teamFromToken(bearerFrom(req) ?? cookieToken ?? null);
}

/**
 * Record the first authenticated access to a target (for the speed score).
 * Idempotent: only the first call sets the timestamp.
 */
export async function recordFirstSeen(scope: string, teamId: string): Promise<number> {
  const key = `firstSeen:${scope}:${teamId}`;
  const now = Date.now();
  const set = await redis.set(key, String(now), { nx: true });
  if (set === "OK") return now;
  const existing = await redis.get<string>(key);
  return existing ? Number(existing) : now;
}

export async function getFirstSeen(scope: string, teamId: string): Promise<number | null> {
  const v = await redis.get<string>(`firstSeen:${scope}:${teamId}`);
  return v ? Number(v) : null;
}
