/**
 * Shared domain model for Site 3 — "Anomalous Specimen" clinical registry.
 * Safe for server + client (no secrets).
 */

export const CLASSES = ["Dormant", "Volatile", "Apex", "Anomalous", "Singular"] as const;
export const STATUSES = ["Contained", "Breached", "Pending", "Lost", "Neutralized"] as const;
export const CELL_TYPES = ["Faraday", "Cryogenic", "Vacuum", "Reinforced", "Null-Field"] as const;
export const SITES = ["Site-04", "Site-19", "Site-77", "Deep Vault", "Black Annex"] as const;

export type Containment = {
  cellType: string;
  protocol: string;
  lastReview: string; // ISO date
};

export type Specimen = {
  uuid: string;
  designation: string; // e.g. SP-3041
  className: string;
  threatLevel: number; // 1..5
  status: string;
  summary: string;
  // OCR-only (rendered into a messy scanned chart image). Some charts have an
  // illegible/redacted reading (null) — the chart shows "——"; leave it empty.
  coreTemp: number | null; // °C
  fieldStrength: number | null; // mHz
  // API-only deeply-nested dossier (never in the HTML UI):
  dossier: {
    containment: Containment;
    intake: { site: string; date: string };
    incidents: number;
  };
};

export type PublicSpecimen = Pick<
  Specimen,
  "uuid" | "designation" | "className" | "threatLevel" | "status" | "summary"
>;

export function toPublicSpecimen(s: Specimen): PublicSpecimen {
  return {
    uuid: s.uuid,
    designation: s.designation,
    className: s.className,
    threatLevel: s.threatLevel,
    status: s.status,
    summary: s.summary,
  };
}

export const SPEC_PAGE_SIZE = 18;
/** Messy "scanned" containment chart — rendered on the fly (runtime SVG), OCR-only. */
export function chartPath(uuid: string): string {
  return `/api/specimen/chart/${uuid}`;
}
