/** Shared domain for Site 6 — "Underground Compute & ASIC Marketplace".
 *
 * Business-registry pattern: a TABLE shows a few columns; a "Detail" button
 * opens a popup (loaded via AJAX after a delay) with the deep settlement; a
 * "Documents" toggle lists several NAMED PDFs per lot, each carrying different
 * fields that must be OCR'd. */

export const HARDWARE = [
  "NVIDIA H100 80GB SXM ×8", "NVIDIA H200 141GB ×4", "Google TPU v5p pod-slice",
  "AMD MI300X ×8", "Cerebras CS-3 wafer", "Groq LPU rack", "NVIDIA B200 ×4",
  "Bitmain Antminer S21 lot", "Untethered AI appliance", "Tenstorrent Galaxy ×2",
] as const;
export const CATEGORIES = ["GPU", "TPU", "ASIC", "Wafer", "Cluster"] as const;
export const CUSTODIANS = ["Meridian Holdings", "Grayport Logistics", "Nine Lives LLC", "Cold Harbor Trust", "Vantablack Freight"] as const;
export const FACILITIES = ["Reykjavík DC-3", "Svalbard Vault", "Macau Bonded Zone", "Tallinn Annex", "Sealand Platform"] as const;

export type Lot = {
  uuid: string;
  hardware: string;
  category: string;
  listedAt: string;
  // Per-record arithmetic challenge ("a + b = ?") shown as a distorted image;
  // its answer must be passed to open the Detail. Differs per lot.
  gate: { a: number; b: number };
  // deep settlement — loaded in the Detail popup / hidden API (fingerprint gated):
  settlement: { buyerId: string; clearingPriceUsd: number; escrowRef: string };
  // OCR-only, spread across the named PDF documents:
  docs: {
    receipt: { hammerPriceUsd: number; serial: string };
    custody: { custodian: string; originFacility: string };
    spec: { ratedTflops: number; powerKw: number };
  };
};

/** Public/obfuscated table row — bids masked, no settlement, no documents. */
export type PublicLot = {
  uuid: string;
  hardware: string;
  category: string;
  listedAt: string;
  maskedBid: string;
};

export function toPublicLot(l: Lot): PublicLot {
  return { uuid: l.uuid, hardware: l.hardware, category: l.category, listedAt: l.listedAt, maskedBid: "$██,███" };
}

/** The named PDF documents attached to every lot (the "Documents" toggle). */
export const LOT_DOCUMENTS = [
  { key: "receipt", name: "settlement-receipt.pdf", label: "Settlement Receipt" },
  { key: "custody", name: "chain-of-custody.pdf", label: "Chain of Custody" },
  { key: "spec", name: "spec-sheet.pdf", label: "Spec Sheet" },
] as const;

export function gateAnswer(l: Lot): number {
  return l.gate.a + l.gate.b;
}

export const ASIC_PAGE_SIZE = 12;
/** Named documents + the per-lot arithmetic gate — rendered on the fly (runtime
 *  SVG, OCR-only), so the marketplace scales with no committed files. */
export function docPath(uuid: string, name: string): string {
  return `/api/asic/doc/${uuid}/${encodeURIComponent(name)}`;
}
export function challengePath(uuid: string): string {
  return `/api/asic/challenge/${uuid}`;
}
