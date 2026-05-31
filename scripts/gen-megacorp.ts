/**
 * Deterministic generator for Site 1 (OmniCorp Job Portal).
 *
 *   npm run gen:megacorp
 *
 * Produces:
 *   - data/megacorp.json                              (canonical ground truth)
 *   - public/challenges/megacorp/salary/<uuid>.png    (OCR-only salary+email)
 *
 * Run locally and commit the output. Generation is fully deterministic (fixed
 * faker seed), so re-running reproduces identical data + images.
 */
import { faker } from "@faker-js/faker";
import { createCanvas } from "@napi-rs/canvas";
import { mkdirSync, writeFileSync, rmSync, existsSync } from "node:fs";
import path from "node:path";
import {
  REGIONS,
  DEPARTMENTS,
  LEVELS,
  EMPLOYMENT,
  type Listing,
} from "../lib/megacorp";

const TOTAL = Number(process.env.MEGACORP_COUNT) || 600; // scale: MEGACORP_COUNT=1000
const ROOT = path.resolve(__dirname, "..");
const DATA_PATH = path.join(ROOT, "data", "megacorp.json");
const IMG_DIR = path.join(ROOT, "public", "challenges", "megacorp", "salary");

function pick<T>(arr: readonly T[]): T {
  return arr[faker.number.int({ min: 0, max: arr.length - 1 })];
}

function makeListing(): Listing {
  const department = pick(DEPARTMENTS);
  const level = pick(LEVELS);
  const region = pick(REGIONS).id;
  const min = faker.number.int({ min: 60, max: 220 }) * 1000;
  const max = min + faker.number.int({ min: 20, max: 140 }) * 1000;
  const first = faker.person.firstName();
  const last = faker.person.lastName();
  const recruiterEmail = `${first[0].toLowerCase()}.${last.toLowerCase()}@omnicorp.example`;
  return {
    uuid: faker.string.uuid(),
    title: `${level} ${faker.commerce.productAdjective()} ${department.split(" ")[0]} ${faker.person.jobType()}`,
    department,
    region,
    level,
    employmentType: pick(EMPLOYMENT),
    location: `${faker.location.city()} Hub`,
    postedAt: faker.date.recent({ days: 90 }).toISOString().slice(0, 10),
    summary: faker.company.catchPhrase(),
    salaryMin: min,
    salaryMax: max,
    recruiterEmail,
  };
}

/** Render an obfuscated PNG: readable by OCR (Tesseract), not by text parsing. */
function renderSalaryImage(listing: Listing): Buffer {
  const w = 460;
  const h = 150;
  const canvas = createCanvas(w, h);
  const ctx = canvas.getContext("2d");

  // Slightly noisy off-white paper.
  ctx.fillStyle = "#f4f1ea";
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = `rgba(0,0,0,${faker.number.float({ min: 0.02, max: 0.08 })})`;
    ctx.fillRect(
      faker.number.int({ min: 0, max: w }),
      faker.number.int({ min: 0, max: h }),
      1,
      1
    );
  }
  // A couple of stray "scanner" lines.
  ctx.strokeStyle = "rgba(0,0,0,0.12)";
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(0, faker.number.int({ min: 0, max: h }));
    ctx.lineTo(w, faker.number.int({ min: 0, max: h }));
    ctx.stroke();
  }

  const salary = `$${listing.salaryMin.toLocaleString()} – $${listing.salaryMax.toLocaleString()}`;

  drawJittered(ctx, "COMPENSATION BAND", 24, 40, 22, "#1a1a1a");
  drawJittered(ctx, salary, 24, 80, 26, "#0b1f3a");
  drawJittered(ctx, listing.recruiterEmail, 24, 120, 20, "#333333");

  return canvas.toBuffer("image/png");
}

function drawJittered(
  ctx: ReturnType<ReturnType<typeof createCanvas>["getContext"]>,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string
) {
  const fonts = ["Arial", "DejaVu Sans", "sans-serif"];
  let cursor = x;
  for (const ch of text) {
    const dy = faker.number.float({ min: -2, max: 2 });
    const fsize = size + faker.number.int({ min: -1, max: 1 });
    ctx.font = `${fsize}px ${fonts[faker.number.int({ min: 0, max: fonts.length - 1 })]}`;
    ctx.fillStyle = color;
    ctx.fillText(ch, cursor, y + dy);
    cursor += ctx.measureText(ch).width + faker.number.float({ min: 0, max: 1.5 });
  }
}

function main() {
  faker.seed(20260529); // determinism

  if (existsSync(IMG_DIR)) rmSync(IMG_DIR, { recursive: true, force: true });
  mkdirSync(IMG_DIR, { recursive: true });
  mkdirSync(path.dirname(DATA_PATH), { recursive: true });

  const listings: Listing[] = [];
  const seen = new Set<string>();
  while (listings.length < TOTAL) {
    const l = makeListing();
    if (seen.has(l.uuid)) continue;
    seen.add(l.uuid);
    listings.push(l);
    writeFileSync(path.join(IMG_DIR, `${l.uuid}.png`), renderSalaryImage(l));
  }

  writeFileSync(DATA_PATH, JSON.stringify(listings, null, 2));

  const byRegion = REGIONS.map(
    (r) => `${r.id}: ${listings.filter((l) => l.region === r.id).length}`
  ).join(", ");
  console.log(`Generated ${listings.length} listings + images.`);
  console.log(`Per region -> ${byRegion}`);
  console.log(`Data: ${path.relative(ROOT, DATA_PATH)}`);
  console.log(`Images: ${path.relative(ROOT, IMG_DIR)}/`);
}

main();
