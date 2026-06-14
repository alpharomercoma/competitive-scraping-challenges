import "server-only";
import { Redis } from "@upstash/redis";

/**
 * Redis access layer.
 *
 * In production (Vercel) we use Upstash Redis over its REST API. For local
 * development / tests / offline verification we fall back to an in-memory mock
 * that implements the small subset of commands this project uses. This keeps
 * the whole challenge runnable for free and without external setup.
 */

export type ScoreMember = { score: number; member: string };

export interface RedisLike {
  get<T = string>(key: string): Promise<T | null>;
  set(
    key: string,
    value: string | number,
    opts?: { ex?: number; nx?: boolean }
  ): Promise<"OK" | null>;
  incr(key: string): Promise<number>;
  expire(key: string, seconds: number): Promise<number>;
  exists(key: string): Promise<number>;
  del(key: string): Promise<number>;
  sadd(key: string, ...members: string[]): Promise<number>;
  scard(key: string): Promise<number>;
  lpush(key: string, ...values: string[]): Promise<number>;
  ltrim(key: string, start: number, stop: number): Promise<"OK">;
  lrange(key: string, start: number, stop: number): Promise<string[]>;
  zadd(
    key: string,
    ...members: ScoreMember[]
  ): Promise<number | null>;
  zrange(
    key: string,
    start: number,
    stop: number,
    opts?: { rev?: boolean; withScores?: boolean }
  ): Promise<string[]>;
  zscore(key: string, member: string): Promise<number | null>;
  zrevrank(key: string, member: string): Promise<number | null>;
  zcard(key: string): Promise<number>;
}

// ---------------------------------------------------------------------------
// In-memory mock (dev / test fallback)
// ---------------------------------------------------------------------------

type Entry = { value: unknown; expiresAt?: number };

class MemoryRedis implements RedisLike {
  private store = new Map<string, Entry>();

  private alive(key: string): Entry | undefined {
    const e = this.store.get(key);
    if (!e) return undefined;
    if (e.expiresAt && e.expiresAt <= now()) {
      this.store.delete(key);
      return undefined;
    }
    return e;
  }

  async get<T = string>(key: string): Promise<T | null> {
    const e = this.alive(key);
    return e ? (e.value as T) : null;
  }

  async set(
    key: string,
    value: string | number,
    opts?: { ex?: number; nx?: boolean }
  ): Promise<"OK" | null> {
    if (opts?.nx && this.alive(key)) return null;
    this.store.set(key, {
      value: String(value),
      expiresAt: opts?.ex ? now() + opts.ex * 1000 : undefined,
    });
    return "OK";
  }

  async incr(key: string): Promise<number> {
    const e = this.alive(key);
    const n = (e ? Number(e.value) : 0) + 1;
    this.store.set(key, { value: n, expiresAt: e?.expiresAt });
    return n;
  }

  async expire(key: string, seconds: number): Promise<number> {
    const e = this.alive(key);
    if (!e) return 0;
    e.expiresAt = now() + seconds * 1000;
    return 1;
  }

  async exists(key: string): Promise<number> {
    return this.alive(key) ? 1 : 0;
  }

  async del(key: string): Promise<number> {
    return this.store.delete(key) ? 1 : 0;
  }

  async sadd(key: string, ...members: string[]): Promise<number> {
    const e = this.alive(key);
    const set = (e?.value as Set<string>) ?? new Set<string>();
    let added = 0;
    for (const m of members) {
      if (!set.has(m)) {
        set.add(m);
        added++;
      }
    }
    this.store.set(key, { value: set, expiresAt: e?.expiresAt });
    return added;
  }

  async scard(key: string): Promise<number> {
    const e = this.alive(key);
    return e ? (e.value as Set<string>).size : 0;
  }

  async lpush(key: string, ...values: string[]): Promise<number> {
    const e = this.alive(key);
    const list = (e?.value as string[]) ?? [];
    list.unshift(...values);
    this.store.set(key, { value: list, expiresAt: e?.expiresAt });
    return list.length;
  }

  async ltrim(key: string, start: number, stop: number): Promise<"OK"> {
    const e = this.alive(key);
    if (!e) return "OK";
    const list = e.value as string[];
    const end = stop < 0 ? list.length + stop + 1 : stop + 1;
    e.value = list.slice(start, end);
    return "OK";
  }

  async lrange(key: string, start: number, stop: number): Promise<string[]> {
    const e = this.alive(key);
    if (!e) return [];
    const list = e.value as string[];
    const end = stop < 0 ? list.length + stop + 1 : stop + 1;
    return list.slice(start, end);
  }

  async zadd(key: string, ...members: ScoreMember[]): Promise<number | null> {
    const e = this.alive(key);
    const map = (e?.value as Map<string, number>) ?? new Map<string, number>();
    let added = 0;
    for (const { score, member } of members) {
      if (!map.has(member)) added++;
      map.set(member, score);
    }
    this.store.set(key, { value: map, expiresAt: e?.expiresAt });
    return added;
  }

  private sorted(key: string, rev: boolean): [string, number][] {
    const e = this.alive(key);
    if (!e) return [];
    const arr = [...(e.value as Map<string, number>).entries()];
    arr.sort((a, b) => (a[1] === b[1] ? a[0].localeCompare(b[0]) : a[1] - b[1]));
    if (rev) arr.reverse();
    return arr;
  }

  async zrange(
    key: string,
    start: number,
    stop: number,
    opts?: { rev?: boolean; withScores?: boolean }
  ): Promise<string[]> {
    const arr = this.sorted(key, opts?.rev ?? false);
    const end = stop < 0 ? arr.length + stop + 1 : stop + 1;
    const slice = arr.slice(start, end);
    if (opts?.withScores) {
      return slice.flatMap(([m, s]) => [m, String(s)]);
    }
    return slice.map(([m]) => m);
  }

  async zscore(key: string, member: string): Promise<number | null> {
    const e = this.alive(key);
    if (!e) return null;
    const v = (e.value as Map<string, number>).get(member);
    return v ?? null;
  }

  async zrevrank(key: string, member: string): Promise<number | null> {
    const arr = this.sorted(key, true);
    const idx = arr.findIndex(([m]) => m === member);
    return idx === -1 ? null : idx;
  }

  async zcard(key: string): Promise<number> {
    const e = this.alive(key);
    return e ? (e.value as Map<string, number>).size : 0;
  }
}

function now(): number {
  // Date.now is fine in app/runtime; only workflow scripts forbid it.
  return Date.now();
}

// ---------------------------------------------------------------------------
// Singleton selection
// ---------------------------------------------------------------------------

declare global {
  var __memoryRedis: MemoryRedis | undefined;
}

/**
 * Resolve the Upstash REST credentials from whichever naming scheme is present.
 * Direct Upstash integrations expose `UPSTASH_REDIS_REST_*`; the Vercel
 * Marketplace "KV" integration (also Upstash under the hood) exposes
 * `KV_REST_API_URL` / `KV_REST_API_TOKEN`. Both are the same REST endpoint +
 * full-access token, so accept either. (`KV_URL`/`REDIS_URL` are `rediss://`
 * TCP URLs for non-REST clients — deliberately ignored here.)
 */
function restCredentials(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
  return url && token ? { url, token } : null;
}

function makeRedis(): RedisLike {
  const creds = restCredentials();
  if (creds) {
    return new Redis(creds) as unknown as RedisLike;
  }
  // Reuse one mock across hot reloads / route invocations in the same process.
  if (!globalThis.__memoryRedis) globalThis.__memoryRedis = new MemoryRedis();
  return globalThis.__memoryRedis;
}

export const redis: RedisLike = makeRedis();

export const usingMemoryRedis = restCredentials() === null;
