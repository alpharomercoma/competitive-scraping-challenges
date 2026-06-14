import "server-only";
import { redis, usingMemoryRedis } from "../redis";
import type { LimitResult } from "../ratelimit";

/**
 * Rotation gate (Specimen + ASIC). A steady-state per-(team, IP) request budget:
 * after ~N hits from one egress IP, that (team, IP) pair is parked on a short
 * cooldown. To keep scraping at speed you must present a fresh proxy IP — i.e.
 * rotate (the talk's residential/datacenter proxy rotation).
 *
 * Why keyed on (token, IP) and not IP alone:
 *  - Free-list proxies are globally shared + flaky; a pure per-IP ban would
 *    collide across unrelated users and brick teams when a proxy dies.
 *  - Participants behind one venue NAT would collectively punish each other.
 * Keying on (token, IP) forces *each team* to rotate without that collateral
 * damage, and a cooldown (not a permanent ban) means the proxy-less can still
 * finish slowly — rotation is a speed advantage, not a hard wall.
 */

export const ROTATION_THRESHOLD = Number(process.env.ROTATION_THRESHOLD ?? 15);
export const ROTATION_COOLDOWN = Number(process.env.ROTATION_COOLDOWN ?? 90); // seconds

/** Enabled in production (real IPs) only, unless force-toggled. */
export function rotationEnabled(): boolean {
  if (process.env.ROTATION_FORCE === "1") return true;
  if (process.env.ROTATION_DISABLED === "1") return false;
  // Enable once a persistent Redis is wired up (either naming scheme).
  return !usingMemoryRedis;
}

export async function rotationGate(scope: string, tokenId: string, ip: string): Promise<LimitResult> {
  const id = `${tokenId}:${ip}`;
  const parkKey = `rotpark:${scope}:${id}`;

  const until = await redis.get<string>(parkKey);
  if (until) {
    const retryAfter = Math.max(1, Math.ceil((Number(until) - Date.now()) / 1000));
    return {
      ok: false,
      status: 429,
      retryAfter,
      reason: "This egress IP is exhausted for your team. Rotate to a fresh proxy IP to keep scraping (or wait out the cooldown).",
    };
  }

  const cntKey = `rot:${scope}:${id}`;
  const count = await redis.incr(cntKey);
  if (count === 1) await redis.expire(cntKey, ROTATION_COOLDOWN * 2);
  if (count > ROTATION_THRESHOLD) {
    await redis.set(parkKey, String(Date.now() + ROTATION_COOLDOWN * 1000), { ex: ROTATION_COOLDOWN });
    await redis.del(cntKey); // fresh budget after the cooldown
    return {
      ok: false,
      status: 429,
      retryAfter: ROTATION_COOLDOWN,
      reason: `IP request budget reached (${ROTATION_THRESHOLD}). Rotate your egress IP (proxy) to continue at speed.`,
    };
  }
  return { ok: true, status: 200 };
}
