import "server-only";
import rawAudio from "../../../data/syndicate-audio.json";
import {
  toPublicMember,
  isInnerCircle,
  SYN_PAGE_SIZE,
  AUDIO_VARIANTS,
  FACTIONS,
  TERRITORIES,
  STATUSES,
  type Member,
  type PublicMember,
} from "../../syndicate";
import { normalizedSimilarity, type FieldSpec } from "../scoring";
import { createHmac } from "node:crypto";
import { challengeCount } from "../scale";
import { recordRng, pick, int, personName, isoDate, idFromIndex, indexFromId, type Rng } from "../synth";

/** On-the-fly bounty registry — members generated deterministically by index.
 *  A small fixed inner circle (first INNER indices = Boss/Underboss) is the
 *  audio-gated tier; the rest are the outer registry. The audio CAPTCHA itself
 *  stays a committed, per-team gate (below). */

export const SYNDICATE_ID_KEY = "uuid";
export const INNER_CIRCLE_SIZE = 8;
const CODE_ADJ = ["silent", "crimson", "iron", "hollow", "ashen", "pale", "grim", "velvet", "brass", "onyx", "smoke", "salt", "amber", "cobalt", "rust", "glass"];
const CODE_ANIMAL = ["wolf", "raven", "viper", "moth", "jackal", "heron", "lynx", "shrike", "adder", "marten", "falcon", "boar", "stoat", "crane", "weasel", "owl"];
const OUTER_RANKS = ["Runner", "Enforcer", "Lieutenant"];

type AudioChallenge = { variant: number; words: string[]; answer: string };
const AUDIO = rawAudio as AudioChallenge[];

export function syndicateCount(): number {
  return challengeCount("syndicate");
}

export function member(i: number): Member {
  const r: Rng = recordRng("syndicate", i);
  const inner = i < INNER_CIRCLE_SIZE;
  const rank = inner ? (i % 4 === 0 ? "Boss" : "Underboss") : pick(r, OUTER_RANKS);
  const { first, last } = personName(r);
  return {
    uuid: idFromIndex("SYN", i),
    codename: `${pick(r, CODE_ADJ)}-${pick(r, CODE_ANIMAL)}`,
    rank,
    faction: pick(r, FACTIONS),
    territory: pick(r, TERRITORIES),
    status: pick(r, STATUSES),
    joinedAt: isoDate(r, 2015, 2025),
    realName: `${first} ${last}`,
    bounty: int(r, 5, 480) * 1000,
  };
}

export function getMember(uuid: string): Member | undefined {
  const i = indexFromId("SYN", uuid);
  if (i == null || i >= syndicateCount()) return undefined;
  return member(i);
}

export function allMembers(): Member[] {
  const n = syndicateCount();
  const out = new Array<Member>(n);
  for (let i = 0; i < n; i++) out[i] = member(i);
  return out;
}

export const SYNDICATE_FIELDS: FieldSpec[] = [
  { key: "codename", type: "fuzzy" },
  { key: "rank", type: "exact" },
  { key: "faction", type: "exact" },
  { key: "territory", type: "exact" },
  { key: "status", type: "exact" },
  { key: "joinedAt", type: "exact" },
  { key: "realName", type: "fuzzy" }, // OCR (dossier)
  { key: "bounty", type: "number" }, // OCR (dossier)
];

export type MemberPage = { items: PublicMember[]; page: number; pageSize: number; total: number; totalPages: number; faction: string | null };

/** Outer registry: clearance-gated, EXCLUDES the audio-gated inner circle. */
export function getRegistryPage(faction: string | null, page: number): MemberPage {
  const n = syndicateCount();
  // Outer members are indices [INNER_CIRCLE_SIZE, n); collect (faction-filtered) indices.
  const idx: number[] = [];
  for (let i = INNER_CIRCLE_SIZE; i < n; i++) {
    if (!faction || member(i).faction === faction) idx.push(i);
  }
  const total = idx.length;
  const totalPages = Math.max(1, Math.ceil(total / SYN_PAGE_SIZE));
  const p = Math.min(Math.max(1, page), totalPages);
  const start = (p - 1) * SYN_PAGE_SIZE;
  const items = idx.slice(start, start + SYN_PAGE_SIZE).map((i) => toPublicMember(member(i)));
  return { items, page: p, pageSize: SYN_PAGE_SIZE, total, totalPages, faction: faction ?? null };
}

/** The audio-gated inner circle (first INNER_CIRCLE_SIZE — Underboss + Boss). */
export function getInnerCircle(): PublicMember[] {
  const n = Math.min(INNER_CIRCLE_SIZE, syndicateCount());
  const out: PublicMember[] = [];
  for (let i = 0; i < n; i++) {
    const m = member(i);
    if (isInnerCircle(m)) out.push(toPublicMember(m));
  }
  return out;
}

// --- audio challenge assignment (deterministic per team; committed gate) -----
export function audioVariantForTeam(teamId: string): number {
  const h = createHmac("sha256", "syn-audio-assignment").update(teamId).digest();
  return h[0] % AUDIO_VARIANTS;
}
export function audioAnswerFor(variant: number): string {
  return AUDIO.find((a) => a.variant === variant)?.answer ?? "";
}
export function matchTranscript(variant: number, transcript: string): { ok: boolean; hits: number; needed: number } {
  const words = AUDIO.find((a) => a.variant === variant)?.words ?? [];
  const tokens = transcript.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  const hits = words.filter((w) => tokens.some((t) => normalizedSimilarity(t, w) >= 0.7)).length;
  const needed = Math.ceil(words.length * 0.75);
  return { ok: words.length > 0 && hits >= needed, hits, needed };
}
