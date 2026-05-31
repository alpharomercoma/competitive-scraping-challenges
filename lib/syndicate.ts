/**
 * Shared domain model for Site 2 — "The Syndicate" underground bounty registry.
 * Safe for server + client (no secrets).
 */

export const FACTIONS = [
  "Ashen Veil",
  "Crimson Ledger",
  "Hollow Choir",
  "Iron Lantern",
] as const;

export const TERRITORIES = [
  "Dock Wards",
  "The Spires",
  "Undercity",
  "Saltmarket",
  "Glass Quarter",
  "Ember Row",
  "The Verge",
  "Old Cartel",
] as const;

export const RANKS = [
  "Runner",
  "Enforcer",
  "Lieutenant",
  "Underboss", // inner circle
  "Boss", // inner circle
] as const;

export const STATUSES = ["Active", "Burned", "Missing", "Deceased", "Made"] as const;

// Top two ranks are the audio-gated "inner circle".
export const INNER_CIRCLE_RANKS: readonly string[] = ["Underboss", "Boss"];

export type Member = {
  uuid: string;
  codename: string;
  rank: string;
  faction: string;
  territory: string;
  status: string;
  joinedAt: string; // ISO date
  // OCR-only (rendered into the scanned dossier PDF, never sent as text):
  realName: string;
  bounty: number;
};

export type PublicMember = Omit<Member, "realName" | "bounty">;

export function toPublicMember(m: Member): PublicMember {
  const { realName: _r, bounty: _b, ...rest } = m;
  void _r;
  void _b;
  return rest;
}

export function isInnerCircle(m: { rank: string }): boolean {
  return INNER_CIRCLE_RANKS.includes(m.rank);
}

export const SYN_PAGE_SIZE = 16;
export const AUDIO_DIR = "/challenges/syndicate/audio";

/** Scanned dossier — rendered on the fly (runtime SVG), OCR-only (realName + bounty). */
export function dossierPath(uuid: string): string {
  return `/api/syndicate/dossier/${uuid}`;
}

// One of N pre-generated audio challenges is assigned per team.
export const AUDIO_VARIANTS = 12;
export function audioPath(variant: number): string {
  return `${AUDIO_DIR}/intercept-${variant}.wav`;
}
