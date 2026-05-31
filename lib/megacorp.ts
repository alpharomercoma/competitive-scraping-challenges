/**
 * Shared domain model for Site 1 — "OmniCorp" Dystopian Job Portal.
 * Safe to import from both server and client (no secrets here).
 */

export type Region = { id: string; name: string };

export const REGIONS: Region[] = [
  { id: "na-east", name: "North America — East" },
  { id: "na-west", name: "North America — West" },
  { id: "eu-central", name: "Europe — Central" },
  { id: "apac", name: "Asia-Pacific" },
  { id: "latam", name: "Latin America" },
  { id: "mena", name: "Middle East & North Africa" },
];

export const DEPARTMENTS = [
  "Synergy Engineering",
  "Predictive Compliance",
  "Autonomous Logistics",
  "Behavioral Analytics",
  "Quantum Infrastructure",
  "Narrative Operations",
  "Asset Reclamation",
  "Executive Wellness",
] as const;

export const LEVELS = ["Associate", "Senior", "Staff", "Principal", "Director"] as const;
export const EMPLOYMENT = ["Full-time", "Contract", "Indefinite", "Probationary"] as const;

export type Listing = {
  uuid: string;
  title: string;
  department: string;
  region: string; // region id
  level: string;
  employmentType: string;
  location: string;
  postedAt: string; // ISO date
  summary: string;
  // OCR-only fields — rendered into an image, never sent as text:
  salaryMin: number;
  salaryMax: number;
  recruiterEmail: string;
};

export type PublicListing = Omit<
  Listing,
  "salaryMin" | "salaryMax" | "recruiterEmail"
>;

/** Strip the OCR-only fields for any public (HTML/JSON) response. */
export function toPublic(l: Listing): PublicListing {
  const { salaryMin: _min, salaryMax: _max, recruiterEmail: _email, ...rest } = l;
  void _min;
  void _max;
  void _email;
  return rest;
}

export const PAGE_SIZE = 20;
export const SALARY_IMAGE_DIR = "/challenges/megacorp/salary";

export function salaryImagePath(uuid: string): string {
  return `${SALARY_IMAGE_DIR}/${uuid}.png`;
}
