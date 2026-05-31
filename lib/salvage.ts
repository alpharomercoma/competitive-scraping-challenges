/** Shared domain for Site 4 — "Abyssal Deep-Sea Salvage Registry". */

export const VESSEL_CLASSES = ["Galleon", "Frigate", "Steamer", "Clipper", "Ironclad", "U-Boat", "Liner"] as const;
export const OCEANS = ["North Atlantic", "Caribbean Basin", "South Pacific", "Indian Ocean", "Mediterranean", "Sunda Strait"] as const;
export const CARGOES = ["Bullion", "Silver specie", "Spices", "Porcelain", "Munitions", "Mercury flasks", "Tea chests"] as const;

export type Wreck = {
  uuid: string;
  hullName: string;
  vesselClass: string;
  sankYear: number;
  oceanRegion: string;
  depthM: number;
  estBullionUsd: number;
  // OCR-only (buried in the muddy sonar log image). Some wrecks have UNKNOWN
  // coordinates (null) — the log reads "——"; leave them empty in your submission.
  latitude: number | null;
  longitude: number | null;
  // hover-to-load only (nested manifest API):
  manifest: { primaryCargo: string; tonnage: number; recoveredPct: number };
};

export type PublicWreck = Omit<Wreck, "latitude" | "longitude" | "manifest">;

export function toPublicWreck(w: Wreck): PublicWreck {
  const { latitude: _a, longitude: _b, manifest: _c, ...rest } = w;
  void _a; void _b; void _c;
  return rest;
}

export const SALVAGE_PAGE_SIZE = 12;
export const SONAR_DIR = "/challenges/salvage/sonar";
export function sonarPath(uuid: string): string {
  return `${SONAR_DIR}/${uuid}.png`;
}
