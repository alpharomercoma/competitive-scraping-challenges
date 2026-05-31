/** Shared domain for Site 5 — "Eye in the Sky" High-Roller Ledger. */

export const PARTNER_HOTELS = ["mirage-royale", "oasis-grand", "zenith-tower"] as const;
export const TABLES = ["Baccarat Pit", "High-Limit Roulette", "Sportsbook A", "Poker Room 7", "Slots VIP"] as const;
export const TIERS = ["Regular", "High Roller", "Whale"] as const;

export type Bet = {
  uuid: string;
  table: string;
  market: string;
  odds: number; // American odds, e.g. -110, +260
  tier: string;
  placedAt: string; // ISO timestamp
  // OCR-only (watermarked surveillance snapshot):
  playerId: string;
  payoutUsd: number;
};

export type PublicBet = Omit<Bet, "playerId" | "payoutUsd">;

export function toPublicBet(b: Bet): PublicBet {
  const { playerId: _p, payoutUsd: _u, ...rest } = b;
  void _p; void _u;
  return rest;
}

// Fingerprint expectations (the casino only trusts "US tourists").
export const REQUIRED_LOCALE = "en-US";
export const REQUIRED_TZ = "America/Los_Angeles";

export const CASINO_PAGE_SIZE = 15;
/** Watermarked surveillance slip — rendered on the fly (runtime SVG), OCR-only. */
export function slipPath(uuid: string): string {
  return `/api/casino/slip/${uuid}`;
}
