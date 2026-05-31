import "server-only";
import { toPublicLot, ASIC_PAGE_SIZE, LOT_DOCUMENTS, docPath, gateAnswer, HARDWARE, CATEGORIES, CUSTODIANS, FACILITIES, type Lot, type PublicLot } from "../../asic";
import type { FieldSpec } from "../scoring";
import { challengeCount } from "../scale";
import { recordRng, pick, int, hex, alnum, idFromIndex, indexFromId, type Rng } from "../synth";

/** On-the-fly ASIC marketplace — lots generated deterministically by index. */

export const ASIC_ID_KEY = "uuid";

export function asicCount(): number {
  return challengeCount("asic");
}

export function lot(i: number): Lot {
  const r: Rng = recordRng("asic", i);
  const hammer = int(r, 8, 480) * 1000;
  const hardware = pick(r, HARDWARE);
  const category = pick(r, CATEGORIES);
  const listedAt = `2026-0${int(r, 1, 5)}-${String(int(r, 1, 28)).padStart(2, "0")}T${String(int(r, 0, 23)).padStart(2, "0")}:${String(int(r, 0, 59)).padStart(2, "0")}:00Z`;
  const gate = { a: int(r, 2, 9), b: int(r, 2, 9) };
  return {
    uuid: idFromIndex("LOT", i),
    hardware, category, listedAt, gate,
    settlement: {
      buyerId: `0x${hex(r, 10)}`,
      clearingPriceUsd: hammer + int(r, 1, 40) * 250,
      escrowRef: `ESC-${alnum(r, 6)}`,
    },
    docs: {
      receipt: { hammerPriceUsd: hammer, serial: `SN-${alnum(r, 8)}` },
      custody: { custodian: pick(r, CUSTODIANS), originFacility: pick(r, FACILITIES) },
      spec: { ratedTflops: int(r, 120, 9800), powerKw: int(r, 3, 84) },
    },
  };
}

export function getLot(uuid: string): Lot | undefined {
  const i = indexFromId("LOT", uuid);
  if (i == null || i >= asicCount()) return undefined;
  return lot(i);
}

export function allLots(): Lot[] {
  const n = asicCount();
  const out = new Array<Lot>(n);
  for (let i = 0; i < n; i++) out[i] = lot(i);
  return out;
}

export const ASIC_FIELDS: FieldSpec[] = [
  { key: "hardware", type: "fuzzy" }, // table
  { key: "category", type: "exact" }, // table
  { key: "settlement.buyerId", type: "fuzzy" }, // detail popup / hidden API
  { key: "settlement.clearingPriceUsd", type: "number" }, // detail popup
  { key: "docs.receipt.hammerPriceUsd", type: "number" }, // settlement-receipt
  { key: "docs.receipt.serial", type: "fuzzy" }, // settlement-receipt
  { key: "docs.custody.custodian", type: "fuzzy" }, // chain-of-custody
  { key: "docs.custody.originFacility", type: "fuzzy" }, // chain-of-custody
  { key: "docs.spec.ratedTflops", type: "number" }, // spec-sheet
  { key: "docs.spec.powerKw", type: "number" }, // spec-sheet
];

export type LotPage = { items: PublicLot[]; page: number; pageSize: number; total: number; totalPages: number };

export function getLotPage(page: number): LotPage {
  const total = asicCount();
  const totalPages = Math.max(1, Math.ceil(total / ASIC_PAGE_SIZE));
  const p = Math.min(Math.max(1, page), totalPages);
  const start = (p - 1) * ASIC_PAGE_SIZE;
  const items: PublicLot[] = [];
  for (let i = start; i < Math.min(start + ASIC_PAGE_SIZE, total); i++) items.push(toPublicLot(lot(i)));
  return { items, page: p, pageSize: ASIC_PAGE_SIZE, total, totalPages };
}

export function expectedGateAnswer(uuid: string): number | null {
  const l = getLot(uuid);
  return l ? gateAnswer(l) : null;
}

export function documentsFor(uuid: string): { name: string; label: string; url: string }[] {
  return LOT_DOCUMENTS.map((d) => ({ name: d.name, label: d.label, url: docPath(uuid, d.name) }));
}
