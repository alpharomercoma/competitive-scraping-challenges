import "server-only";
import { redis } from "./redis";

/**
 * Rate limiting + the "fragile origin" circuit breaker.
 *
 * Design decision (see docs/challenges.md): all limits are SCOPED PER
 * PARTICIPANT, keyed by both the team token and the client IP — never global.
 * A global takedown would be unfair (one team ruins the event), ungameable, and
 * impossible on Vercel's autoscaling serverless anyway. Keying on IP (not just
 * token) is deliberate: it forces the talk's actual lesson — distribute workers
 * across proxies/VMs and add humanized backoff, rather than hammering from one
 * box.
 *
 * Two layers:
 *  1. Steady-state sliding-ish window limit -> 429 when exceeded.
 *  2. Burst circuit breaker: too many requests inside a short window trips a
 *     "tarpit" with ESCALATING cooldown. While tripped the origin returns 503
 *     ("origin overloaded"). Each trip is recorded for the stealth score and
 *     the cooldown grows, so the only way back is to actually back off.
 */

export type LimitResult = {
  ok: boolean;
  status: 200 | 429 | 503;
  retryAfter?: number; // seconds
  reason?: string;
  tripped?: boolean;
};

// Steady-state: requests allowed per window per key.
const WINDOW_SECONDS = 10;
const MAX_PER_WINDOW = 25; // generous; a single polite worker never hits this

// Burst circuit breaker: if a key fires more than BURST_MAX inside BURST_WINDOW,
// the origin trips for the key.
const BURST_WINDOW_SECONDS = 3;
const BURST_MAX = 40; // sustained concurrency from one identity/IP trips this
const BASE_COOLDOWN_SECONDS = 15;
const MAX_COOLDOWN_SECONDS = 120;

async function fixedWindow(
  prefix: string,
  key: string,
  windowSeconds: number
): Promise<number> {
  const bucket = Math.floor(Date.now() / 1000 / windowSeconds);
  const redisKey = `${prefix}:${key}:${bucket}`;
  const count = await redis.incr(redisKey);
  if (count === 1) await redis.expire(redisKey, windowSeconds * 2);
  return count;
}

/**
 * Apply rate limiting + circuit breaking for a request scope (e.g. "megacorp").
 * Pass every identifier you want budgeted independently — typically the team
 * token id and the client IP. The strictest outcome wins.
 */
export async function guard(
  scope: string,
  keys: string[]
): Promise<LimitResult> {
  const ids = keys.filter(Boolean);
  if (ids.length === 0) ids.push("anon");

  // 1. Is the origin currently tripped for any of these keys?
  for (const id of ids) {
    const tripKey = `trip:${scope}:${id}`;
    const until = await redis.get<string>(tripKey);
    if (until) {
      const retryAfter = Math.max(
        1,
        Math.ceil((Number(until) - Date.now()) / 1000)
      );
      return {
        ok: false,
        status: 503,
        retryAfter,
        tripped: true,
        reason:
          "Origin overloaded — too many concurrent requests from your client. Back off and distribute your workers.",
      };
    }
  }

  // 2. Burst detection -> trip the breaker with escalating cooldown.
  for (const id of ids) {
    const burst = await fixedWindow(
      `burst:${scope}`,
      id,
      BURST_WINDOW_SECONDS
    );
    if (burst > BURST_MAX) {
      const tripCountKey = `trips:${scope}:${id}`;
      const trips = await redis.incr(tripCountKey);
      await redis.expire(tripCountKey, 3600);
      const cooldown = Math.min(
        MAX_COOLDOWN_SECONDS,
        BASE_COOLDOWN_SECONDS * trips
      );
      const tripKey = `trip:${scope}:${id}`;
      await redis.set(tripKey, String(Date.now() + cooldown * 1000), {
        ex: cooldown,
      });
      return {
        ok: false,
        status: 503,
        retryAfter: cooldown,
        tripped: true,
        reason: `Origin overloaded — circuit tripped (#${trips}) for ${cooldown}s. Reduce concurrency / rotate identities.`,
      };
    }
  }

  // 3. Steady-state window limit -> 429.
  for (const id of ids) {
    const count = await fixedWindow(`rl:${scope}`, id, WINDOW_SECONDS);
    if (count > MAX_PER_WINDOW) {
      return {
        ok: false,
        status: 429,
        retryAfter: WINDOW_SECONDS,
        reason: "Rate limit exceeded. Slow down or add humanized delays.",
      };
    }
  }

  return { ok: true, status: 200 };
}

/** Build a 429/503 Response from a failed LimitResult. */
export function limitResponse(result: LimitResult): Response {
  return new Response(
    JSON.stringify({ error: result.reason, tripped: result.tripped ?? false }),
    {
      status: result.status,
      headers: {
        "content-type": "application/json",
        "retry-after": String(result.retryAfter ?? 10),
      },
    }
  );
}

export const limits = {
  WINDOW_SECONDS,
  MAX_PER_WINDOW,
  BURST_WINDOW_SECONDS,
  BURST_MAX,
  BASE_COOLDOWN_SECONDS,
  MAX_COOLDOWN_SECONDS,
};
