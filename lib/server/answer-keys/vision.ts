import "server-only";
import manifest from "../../../data/vision-tiles.json";
import type { Tile } from "../vision-round";

/**
 * The committed CC0/public-domain tile corpus for the Specimen vision CAPTCHA.
 * Tiles are served under OPAQUE hashed filenames — the category lives only here
 * (server-side), never in the URL, so the answer can't be read off the path.
 * Validated at gen-time (CLIP separability) so the categories are solvable.
 */
type ManifestEntry = { id: string; file: string; category: string; license: string; source: string; attribution: string };

const RAW = manifest as ManifestEntry[];

export const VISION_TILES: Tile[] = RAW.map((m) => ({
  file: m.file,
  category: m.category,
  url: `/challenges/specimen/vision/${m.file}`,
}));

export const VISION_CATEGORIES = [...new Set(RAW.map((m) => m.category))];

/** Total rounds in a scan: VISION_ROUNDS match-rounds + 1 terminal empty round. */
export function visionRounds(): number {
  return Math.max(1, Number(process.env.VISION_ROUNDS) || 2) + 1;
}

/** Ground-truth category for a tile url (reference-solver known-answer fallback). */
export function categoryForUrl(url: string): string | undefined {
  return VISION_TILES.find((t) => t.url === url)?.category;
}
