import "server-only";
import { redis } from "../redis";

/**
 * Leaderboard backed by a Redis sorted set. Completeness is the primary score;
 * speed and stealth are encoded into the sub-integer part so they only ever
 * break ties between equally-complete submissions (they can never overcome a
 * higher completeness).
 */

export type ScoreInput = {
  completeness: number; // [0,1]
  accuracy: number; // [0,1]
  speedSeconds: number | null;
  stealth: number; // [0,1]
};

export type LeaderRow = {
  rank: number;
  teamName: string;
  completeness: number;
  accuracy: number;
  speedSeconds: number | null;
  stealthGrade: string;
  stealth: number;
  composite: number;
};

const DAY = 86400;

export function composite(input: ScoreInput): number {
  const speedTie =
    input.speedSeconds == null
      ? 0
      : Math.max(0, 1 - Math.min(input.speedSeconds, DAY) / DAY);
  return input.completeness * 1e9 + speedTie * 0.6 + input.stealth * 0.39;
}

export async function updateScore(
  challenge: string,
  teamId: string,
  teamName: string,
  input: ScoreInput,
  stealthGrade: string
): Promise<{ composite: number }> {
  const score = composite(input);
  const existing = await redis.zscore(`lb:${challenge}`, teamId);
  // Only keep a team's best submission.
  if (existing != null && existing >= score) {
    return { composite: existing };
  }
  await redis.zadd(`lb:${challenge}`, { score, member: teamId });
  await redis.set(
    `lb:meta:${challenge}:${teamId}`,
    JSON.stringify({ teamName, ...input, stealthGrade, composite: score })
  );
  return { composite: score };
}

export async function getTop(challenge: string, n = 50): Promise<LeaderRow[]> {
  const ids = await redis.zrange(`lb:${challenge}`, 0, n - 1, { rev: true });
  const rows: LeaderRow[] = [];
  for (let i = 0; i < ids.length; i++) {
    const raw = await redis.get<string>(`lb:meta:${challenge}:${ids[i]}`);
    if (!raw) continue;
    const meta = typeof raw === "string" ? JSON.parse(raw) : raw;
    rows.push({
      rank: i + 1,
      teamName: meta.teamName ?? ids[i],
      completeness: meta.completeness ?? 0,
      accuracy: meta.accuracy ?? 0,
      speedSeconds: meta.speedSeconds ?? null,
      stealthGrade: meta.stealthGrade ?? "—",
      stealth: meta.stealth ?? 0,
      composite: meta.composite ?? 0,
    });
  }
  return rows;
}

export async function getRank(challenge: string, teamId: string): Promise<number | null> {
  const rank = await redis.zrevrank(`lb:${challenge}`, teamId);
  return rank == null ? null : rank + 1;
}
