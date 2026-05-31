import "server-only";
import { createHmac, timingSafeEqual, randomInt } from "node:crypto";
import { secretString } from "../tokens";

/**
 * Multi-round visual object-recognition CAPTCHA (the "biometric vision scan" on
 * the Specimen dossier vault) — a reCAPTCHA-style image grid solvable only by a
 * vision model (CLIP / SigLIP zero-shot). Each round shows a 3×3 grid of photo
 * tiles and a target label ("select all tiles with a motorcycle"); selecting the
 * matches advances to a fresh grid (the "tiles fade, new ones appear" dynamic).
 * The final round contains ZERO matches — you must submit an empty selection to
 * prove you actually classified rather than always-clicking.
 *
 * Stateless: each round's correct indices ride inside an HMAC-signed token, so
 * the server re-derives the answer on verify and stores nothing. The committed
 * tile corpus (data/vision-tiles.json) is validated at gen-time so the chosen
 * categories are reliably separable by the reference model — i.e. solvable.
 */

export type Tile = { file: string; category: string; url: string };

export type PublicTile = { idx: number; url: string };
export type PublicRound = {
  roundId: string;
  round: number; // 1-based
  totalRounds: number; // including the terminal empty round
  target: string; // category label to select ("none of these" semantics when terminal)
  terminal: boolean;
  tiles: PublicTile[];
};

type RoundClaims = {
  teamId: string;
  r: number;
  L: number;
  target: string;
  correct: number[]; // correct tile indices for this round
  nonce: string;
  iat: number;
};

const GRID = 9;
const MAX_AGE_SECONDS = 10 * 60;

function b64url(buf: Buffer): string {
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function unb64url(s: string): Buffer {
  return Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64");
}

export function signRoundToken(claims: RoundClaims): string {
  const body = b64url(Buffer.from(JSON.stringify(claims), "utf8"));
  const tag = createHmac("sha256", secretString()).update(body).digest("hex").slice(0, 32);
  return `${body}.${tag}`;
}

export function verifyRoundToken(token: string | undefined, nowSeconds: number): RoundClaims | null {
  if (!token || !token.includes(".")) return null;
  const [body, tag] = token.split(".");
  const expected = createHmac("sha256", secretString()).update(body).digest("hex").slice(0, 32);
  if (!tag || tag.length !== expected.length) return null;
  try {
    if (!timingSafeEqual(Buffer.from(tag), Buffer.from(expected))) return null;
  } catch {
    return null;
  }
  try {
    const claims = JSON.parse(unb64url(body).toString("utf8")) as RoundClaims;
    if (!Array.isArray(claims.correct) || typeof claims.r !== "number") return null;
    if (nowSeconds - claims.iat > MAX_AGE_SECONDS) return null;
    return claims;
  } catch {
    return null;
  }
}

/** Order-insensitive exact set comparison of selected vs correct tile indices. */
export function checkExactSet(selected: unknown, correct: number[]): boolean {
  if (!Array.isArray(selected)) return false;
  const a = [...new Set(selected.map((n) => Number(n)).filter((n) => Number.isInteger(n)))].sort((x, y) => x - y);
  const b = [...new Set(correct)].sort((x, y) => x - y);
  if (a.length !== b.length) return false;
  return a.every((v, i) => v === b[i]);
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(0, i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function byCategory(pool: Tile[]): Map<string, Tile[]> {
  const m = new Map<string, Tile[]>();
  for (const t of pool) {
    if (!m.has(t.category)) m.set(t.category, []);
    m.get(t.category)!.push(t);
  }
  return m;
}

/**
 * Build one round. Non-terminal rounds embed 1–4 tiles of a randomly chosen
 * present target plus distractors; the terminal round embeds NO tiles of its
 * target (correct = []). Returns the public round, the signed token, and the
 * correct indices (also inside the token).
 */
export function buildRound(
  teamId: string,
  r: number,
  L: number,
  pool: Tile[],
  nowSeconds: number
): { round: PublicRound; token: string; correct: number[] } {
  const groups = byCategory(pool);
  const categories = [...groups.keys()];
  const terminal = r >= L;

  let chosen: Tile[];
  let target: string;

  if (terminal) {
    // Pick a target, then fill the grid only with OTHER categories.
    target = categories[randomInt(0, categories.length)];
    const others = pool.filter((t) => t.category !== target);
    chosen = shuffle(others).slice(0, GRID);
  } else {
    // Pick a target that has at least 2 tiles and at least 2 distractor categories.
    const eligible = categories.filter((c) => (groups.get(c)?.length ?? 0) >= 2 && categories.length >= 3);
    target = (eligible.length ? eligible : categories)[randomInt(0, (eligible.length ? eligible : categories).length)];
    const targetTiles = groups.get(target)!;
    const maxMatch = Math.min(4, targetTiles.length, GRID - 2);
    const matchCount = Math.max(1, randomInt(1, maxMatch + 1));
    const matches = shuffle(targetTiles).slice(0, matchCount);
    const distractors = shuffle(pool.filter((t) => t.category !== target)).slice(0, GRID - matchCount);
    chosen = shuffle([...matches, ...distractors]);
  }

  const correct = chosen.map((t, i) => (t.category === target ? i : -1)).filter((i) => i >= 0);
  const nonce = b64url(Buffer.from([randomInt(0, 1 << 30).toString(36), randomInt(0, 1 << 30).toString(36)].join("")));
  const claims: RoundClaims = { teamId, r, L, target, correct, nonce, iat: nowSeconds };
  const token = signRoundToken(claims);
  const round: PublicRound = {
    roundId: nonce.slice(0, 10),
    round: r,
    totalRounds: L,
    target,
    terminal,
    tiles: chosen.map((t, i) => ({ idx: i, url: t.url })),
  };
  return { round, token, correct };
}
