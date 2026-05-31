import "server-only";
import { toPublicBet, CASINO_PAGE_SIZE, TABLES, TIERS, type Bet, type PublicBet } from "../../casino";
import type { FieldSpec } from "../scoring";
import { challengeCount } from "../scale";
import { recordRng, pick, int, alnum, idFromIndex, indexFromId, type Rng } from "../synth";

/** On-the-fly high-roller ledger — bets generated deterministically by index. */

export const CASINO_ID_KEY = "uuid";
const TEAMS = ["Lakers", "Celtics", "Yankees", "Chiefs", "Aces", "Knights", "Raptors", "Heat"];
const ODDS = [-110, -120, +100, +150, +260, -200, +320, -150];

export function casinoCount(): number {
  return challengeCount("casino");
}

function market(r: Rng): string {
  const kind = int(r, 0, 2);
  if (kind === 0) return `${pick(r, TEAMS)} ${pick(r, ["-", "+"])}${(int(r, 15, 125) / 10).toFixed(1)}`;
  if (kind === 1) return `${pick(r, TEAMS)} ML`;
  return `O/U ${int(r, 38, 235)}.5`;
}

export function bet(i: number): Bet {
  const r = recordRng("casino", i);
  const table = pick(r, TABLES);
  const mkt = market(r);
  const odds = pick(r, ODDS);
  const tier = pick(r, TIERS);
  const placedAt = `2026-0${int(r, 1, 5)}-${String(int(r, 1, 28)).padStart(2, "0")}T${String(int(r, 0, 23)).padStart(2, "0")}:${String(int(r, 0, 59)).padStart(2, "0")}:${String(int(r, 0, 59)).padStart(2, "0")}Z`;
  const playerId = `VIP-${alnum(r, 5)}`;
  const payoutUsd = int(r, 5, 2400) * 100;
  return { uuid: idFromIndex("BET", i), table, market: mkt, odds, tier, placedAt, playerId, payoutUsd };
}

export function getBet(uuid: string): Bet | undefined {
  const i = indexFromId("BET", uuid);
  if (i == null || i >= casinoCount()) return undefined;
  return bet(i);
}

export function allBets(): Bet[] {
  const n = casinoCount();
  const out = new Array<Bet>(n);
  for (let i = 0; i < n; i++) out[i] = bet(i);
  return out;
}

export const CASINO_FIELDS: FieldSpec[] = [
  { key: "table", type: "exact" },
  { key: "market", type: "fuzzy" },
  { key: "odds", type: "number" },
  { key: "tier", type: "exact" },
  { key: "placedAt", type: "exact" },
  { key: "playerId", type: "fuzzy" }, // OCR (watermarked slip)
  { key: "payoutUsd", type: "number" }, // OCR (watermarked slip)
];

export type BetPage = { items: PublicBet[]; page: number; pageSize: number; total: number; totalPages: number };

export function getBetPage(page: number): BetPage {
  const total = casinoCount();
  const totalPages = Math.max(1, Math.ceil(total / CASINO_PAGE_SIZE));
  const p = Math.min(Math.max(1, page), totalPages);
  const start = (p - 1) * CASINO_PAGE_SIZE;
  const items: PublicBet[] = [];
  for (let i = start; i < Math.min(start + CASINO_PAGE_SIZE, total); i++) items.push(toPublicBet(bet(i)));
  return { items, page: p, pageSize: CASINO_PAGE_SIZE, total, totalPages };
}
