import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { createHmac } from "node:crypto";

/**
 * HMAC-signed tokens used in two places:
 *  - Team API tokens: the participant's credential for the target sites + the
 *    submission endpoint. Contains the teamId.
 *  - Session/cookie gates: short-lived signed cookie proving a participant
 *    visited a required "parent" page before accessing gated content.
 */

/**
 * The HMAC secret. Local dev / CI / `next build` fall back to a well-known
 * insecure string so the app runs offline with zero setup. But on a real
 * deployment (Vercel sets `VERCEL=1` at runtime) an unset `TOKEN_SECRET` would
 * mean every team token and gate cookie is signed with a *public* value —
 * trivially forgeable. Refuse to serve in that case. The check is lazy (inside
 * `resolveSecret`, not at module load) so prerender/build never trips it.
 */
const DEV_FALLBACK_SECRET = "dev-insecure-secret-change-me";
/** Resolve the raw secret, refusing the insecure fallback on a real deployment. */
export function secretString(): string {
  const s = process.env.TOKEN_SECRET;
  if (!s && process.env.VERCEL && process.env.NODE_ENV === "production") {
    throw new Error(
      "TOKEN_SECRET is not set. Generate one (`openssl rand -base64 48`) and add it to the deployment env — without it, team tokens, session cookies and the PoW gate are forgeable."
    );
  }
  return s ?? DEV_FALLBACK_SECRET;
}
let cachedSecret: Uint8Array | null = null;
function secretBytes(): Uint8Array {
  if (!cachedSecret) cachedSecret = new TextEncoder().encode(secretString());
  return cachedSecret;
}

const ISSUER = "csc"; // competitive-scraping-challenge

export type TeamClaims = { teamId: string; teamName: string };

export async function signTeamToken(claims: TeamClaims): Promise<string> {
  return new SignJWT({ teamName: claims.teamName })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(claims.teamId)
    .setIssuer(ISSUER)
    .setAudience("team")
    .setIssuedAt()
    .sign(secretBytes());
}

export async function verifyTeamToken(
  token: string
): Promise<TeamClaims | null> {
  try {
    const { payload } = await jwtVerify(token, secretBytes(), {
      issuer: ISSUER,
      audience: "team",
    });
    if (!payload.sub) return null;
    return { teamId: payload.sub, teamName: String(payload.teamName ?? "") };
  } catch {
    return null;
  }
}

export async function signSessionCookie(
  scope: string,
  ttlSeconds = 30 * 60
): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(ISSUER)
    .setAudience(`gate:${scope}`)
    .setIssuedAt()
    .setExpirationTime(`${ttlSeconds}s`)
    .sign(secretBytes());
}

export async function verifySessionCookie(
  token: string | undefined,
  scope: string
): Promise<boolean> {
  if (!token) return false;
  try {
    await jwtVerify(token, secretBytes(), {
      issuer: ISSUER,
      audience: `gate:${scope}`,
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Per-team scrape nonce: a deterministic marker embedded in a team's view of a
 * target site. The server can recompute it to verify a submission really came
 * from scraping (anti-cheat), without storing anything. Not secret — it's on
 * the page — but it's unique per (team, scope), so answers can't be shared.
 */
export function scrapeNonce(scope: string, teamId: string): string {
  return createHmac("sha256", secretBytes())
    .update(`nonce:${scope}:${teamId}`)
    .digest("hex")
    .slice(0, 16);
}

/** Extract the bearer team token from a request's Authorization header. */
export function bearerFrom(req: Request): string | null {
  const h = req.headers.get("authorization") ?? req.headers.get("Authorization");
  if (!h) return null;
  const m = /^Bearer\s+(.+)$/i.exec(h.trim());
  return m ? m[1] : null;
}
