import "server-only";
import raw from "../../../data/salvage.json";
import { toPublicWreck, SALVAGE_PAGE_SIZE, type Wreck, type PublicWreck } from "../../salvage";
import type { FieldSpec } from "../scoring";

export const WRECKS = raw as Wreck[];
export const SALVAGE_ID_KEY = "uuid";

export const SALVAGE_FIELDS: FieldSpec[] = [
  { key: "hullName", type: "fuzzy" },
  { key: "vesselClass", type: "exact" },
  { key: "sankYear", type: "number" },
  { key: "oceanRegion", type: "exact" },
  { key: "depthM", type: "number" },
  { key: "estBullionUsd", type: "number" },
  { key: "latitude", type: "fuzzy" }, // OCR (sonar log)
  { key: "longitude", type: "fuzzy" }, // OCR (sonar log)
  { key: "manifest.primaryCargo", type: "fuzzy" }, // hover-loaded API
  { key: "manifest.tonnage", type: "number" }, // hover-loaded API
];

export type WreckPage = { items: PublicWreck[]; page: number; pageSize: number; total: number; totalPages: number };

export function getWreckPage(page: number): WreckPage {
  const total = WRECKS.length;
  const totalPages = Math.max(1, Math.ceil(total / SALVAGE_PAGE_SIZE));
  const p = Math.min(Math.max(1, page), totalPages);
  const start = (p - 1) * SALVAGE_PAGE_SIZE;
  return { items: WRECKS.slice(start, start + SALVAGE_PAGE_SIZE).map(toPublicWreck), page: p, pageSize: SALVAGE_PAGE_SIZE, total, totalPages };
}

export function getWreck(uuid: string): Wreck | undefined {
  return WRECKS.find((w) => w.uuid === uuid);
}
