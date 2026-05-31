import "server-only";
import { redis } from "../redis";

/**
 * Stealth grading: did this team's traffic look human, or like a bot hammering
 * the origin? Derived from per-team request-timing variance plus circuit-breaker
 * trips. Light weight in v1 — it nudges the leaderboard, it doesn't dominate it.
 */

const MIN_SAMPLES = 6;
const TIMING_LOG_CAP = 200;

export type StealthResult = { score: number; grade: string; signals: string[] };

function letter(score: number): string {
  if (score >= 0.85) return "A";
  if (score >= 0.7) return "B";
  if (score >= 0.5) return "C";
  if (score >= 0.3) return "D";
  return "F";
}

/** Pure grading from a list of request timestamps (ms) + breaker trip count. */
export function stealthGrade(timestampsMs: number[], trips: number): StealthResult {
  const signals: string[] = [];

  if (timestampsMs.length < MIN_SAMPLES) {
    const score = clamp(0.8 - trips * 0.15);
    signals.push("insufficient-data");
    if (trips > 0) signals.push("breaker-trips");
    return { score, grade: letter(score), signals };
  }

  const sorted = [...timestampsMs].sort((a, b) => a - b);
  const intervals: number[] = [];
  for (let i = 1; i < sorted.length; i++) intervals.push(sorted[i] - sorted[i - 1]);

  const mean = intervals.reduce((a, b) => a + b, 0) / intervals.length;
  const variance =
    intervals.reduce((a, b) => a + (b - mean) ** 2, 0) / intervals.length;
  const std = Math.sqrt(variance);
  const cv = mean > 0 ? std / mean : 0;
  const median = [...intervals].sort((a, b) => a - b)[Math.floor(intervals.length / 2)];

  let score = 1;

  if (median < 250) {
    score -= 0.7;
    signals.push("hammering");
  } else if (median < 600) {
    score -= 0.25;
    signals.push("fast-cadence");
  }

  if (cv < 0.15) {
    score -= 0.55;
    signals.push("too-periodic");
  } else if (cv < 0.3) {
    score -= 0.15;
    signals.push("low-jitter");
  }

  if (trips > 0) {
    score -= trips * 0.15;
    signals.push("breaker-trips");
  }

  if (signals.length === 0) signals.push("human-like");
  score = clamp(score);
  return { score, grade: letter(score), signals };
}

function clamp(n: number): number {
  return Math.max(0, Math.min(1, n));
}

// --- Redis-backed wrappers --------------------------------------------------

export async function recordHit(scope: string, teamId: string): Promise<void> {
  const key = `timing:${scope}:${teamId}`;
  await redis.lpush(key, String(Date.now()));
  await redis.ltrim(key, 0, TIMING_LOG_CAP - 1);
}

export async function computeStealth(scope: string, teamId: string): Promise<StealthResult> {
  const raw = await redis.lrange(`timing:${scope}:${teamId}`, 0, -1);
  const timestamps = raw.map(Number).filter((n) => !Number.isNaN(n));
  const tripsRaw = await redis.get<string>(`trips:${scope}:${teamId}`);
  const trips = tripsRaw ? Number(tripsRaw) : 0;
  return stealthGrade(timestamps, trips);
}
