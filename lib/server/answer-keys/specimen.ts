import "server-only";
import { toPublicSpecimen, SPEC_PAGE_SIZE, CLASSES, STATUSES, CELL_TYPES, SITES, type Specimen, type PublicSpecimen } from "../../specimen";
import type { FieldSpec } from "../scoring";
import { challengeCount } from "../scale";
import { recordRng, pick, int, chance, isoDate, idFromIndex, indexFromId, type Rng } from "../synth";

/** On-the-fly anomaly registry — specimens generated deterministically by index,
 *  preserving the sparse/redacted fields (~12% null vitals, ~10% empty protocol). */

export const SPECIMEN_ID_KEY = "uuid";

const ELEMENTS = ["Hydrogen", "Carbon", "Cobalt", "Radium", "Cesium", "Xenon", "Iodine", "Selenium", "Mercury", "Arsenic", "Thallium", "Barium", "Neon", "Argon", "Krypton", "Sulfur"];
const PHRASES = [
  "bypasses the auxiliary containment field", "exhibits non-euclidean drift under observation", "resists cryogenic suppression",
  "emits a coherent signal on cold boot", "mirrors observer intent after dwell", "degrades the optical sensor array",
  "induces a temporal echo in nearby logs", "self-assembles when unobserved", "overrides the redundant interlock", "saturates the faraday mesh",
];
const VERBS = ["back up", "reroute", "quantize", "calibrate", "purge", "index", "encrypt", "mirror", "hash", "compress"];
const NOUNS = ["interface", "matrix", "array", "bus", "firewall", "protocol", "sensor", "capacitor", "lattice", "driver"];

export function specimenCount(): number {
  return challengeCount("specimen");
}

export function specimen(i: number): Specimen {
  const r: Rng = recordRng("specimen", i);
  const tempRedacted = chance(r, 0.12);
  const fieldRedacted = chance(r, 0.12);
  const noProtocol = chance(r, 0.1);
  const className = pick(r, CLASSES);
  const threatLevel = int(r, 1, 5);
  const status = pick(r, STATUSES);
  const summary = `${pick(r, ELEMENTS)}-class anomaly; ${pick(r, PHRASES)}`;
  const coreTemp = tempRedacted ? null : int(r, -60, 410);
  const fieldStrength = fieldRedacted ? null : int(r, 12, 988);
  const cellType = pick(r, CELL_TYPES);
  const protocol = noProtocol ? "" : `${pick(r, VERBS)} ${pick(r, NOUNS)} every ${int(r, 2, 12)}h`;
  const lastReview = isoDate(r, 2025, 2026);
  const site = pick(r, SITES);
  const intakeDate = isoDate(r, 2018, 2025);
  const incidents = int(r, 0, 37);
  return {
    uuid: idFromIndex("SPC", i),
    designation: `SP-${3001 + i}`,
    className, threatLevel, status, summary, coreTemp, fieldStrength,
    dossier: { containment: { cellType, protocol, lastReview }, intake: { site, date: intakeDate }, incidents },
  };
}

export function getSpecimen(uuid: string): Specimen | undefined {
  const i = indexFromId("SPC", uuid);
  if (i == null || i >= specimenCount()) return undefined;
  return specimen(i);
}

export function allSpecimens(): Specimen[] {
  const n = specimenCount();
  const out = new Array<Specimen>(n);
  for (let i = 0; i < n; i++) out[i] = specimen(i);
  return out;
}

export const SPECIMEN_FIELDS: FieldSpec[] = [
  { key: "designation", type: "exact" },
  { key: "className", type: "exact" },
  { key: "threatLevel", type: "number" },
  { key: "status", type: "exact" },
  { key: "coreTemp", type: "number" }, // OCR
  { key: "fieldStrength", type: "number" }, // OCR
  { key: "dossier.containment.cellType", type: "exact" }, // hidden nested API
  { key: "dossier.containment.protocol", type: "fuzzy" }, // hidden nested API
];

export type SpecimenPage = { items: PublicSpecimen[]; page: number; pageSize: number; total: number; totalPages: number };

export function getSpecimenPage(page: number): SpecimenPage {
  const total = specimenCount();
  const totalPages = Math.max(1, Math.ceil(total / SPEC_PAGE_SIZE));
  const p = Math.min(Math.max(1, page), totalPages);
  const start = (p - 1) * SPEC_PAGE_SIZE;
  const items: PublicSpecimen[] = [];
  for (let i = start; i < Math.min(start + SPEC_PAGE_SIZE, total); i++) items.push(toPublicSpecimen(specimen(i)));
  return { items, page: p, pageSize: SPEC_PAGE_SIZE, total, totalPages };
}
