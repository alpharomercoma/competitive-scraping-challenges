/** Generator for Site 4 (Deep-Sea Salvage). npm run gen:salvage */
import { faker } from "@faker-js/faker";
import { createCanvas } from "@napi-rs/canvas";
import { mkdirSync, writeFileSync, rmSync, existsSync } from "node:fs";
import path from "node:path";
import { VESSEL_CLASSES, OCEANS, CARGOES, type Wreck } from "../lib/salvage";

const TOTAL = Number(process.env.SALVAGE_COUNT) || 84; // scale: SALVAGE_COUNT=2000
const ROOT = path.resolve(__dirname, "..");
const DATA = path.join(ROOT, "data", "salvage.json");
const SONAR = path.join(ROOT, "public", "challenges", "salvage", "sonar");

const pick = <T>(a: readonly T[]): T => a[faker.number.int({ min: 0, max: a.length - 1 })];

function makeWreck(): Wreck {
  const prefix = pick(["HMS", "SS", "RMS", "USS", "MV", "SMS"]);
  // Real archives are incomplete. ~13% of wrecks were never precisely located
  // (coordinates unknown); ~15% have no surviving cargo manifest. Ground truth
  // for those fields is empty — the scorer expects an empty submission too.
  const coordsLost = faker.number.int({ min: 1, max: 100 }) <= 13;
  const cargoLost = faker.number.int({ min: 1, max: 100 }) <= 15;
  return {
    uuid: faker.string.uuid(),
    hullName: `${prefix} ${faker.person.lastName()}`,
    vesselClass: pick(VESSEL_CLASSES),
    sankYear: faker.number.int({ min: 1680, max: 1945 }),
    oceanRegion: pick(OCEANS),
    depthM: faker.number.int({ min: 40, max: 5800 }),
    estBullionUsd: faker.number.int({ min: 2, max: 480 }) * 1_000_000,
    latitude: coordsLost ? null : Number(faker.location.latitude({ min: -55, max: 60 }).toFixed(3)),
    longitude: coordsLost ? null : Number(faker.location.longitude({ min: -160, max: 160 }).toFixed(3)),
    manifest: {
      primaryCargo: cargoLost ? "" : pick(CARGOES),
      tonnage: faker.number.int({ min: 12, max: 4200 }),
      recoveredPct: faker.number.int({ min: 0, max: 80 }),
    },
  };
}

/** Muddy, low-contrast "sonar log" PNG carrying the coordinates (hard OCR). */
function renderSonar(w: Wreck): Buffer {
  const W = 520, H = 300;
  const c = createCanvas(W, H);
  const x = c.getContext("2d");
  // murky blue-green wash
  const g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#16323a");
  g.addColorStop(1, "#0c2026");
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);
  // sonar sweep arcs
  x.strokeStyle = "rgba(120,200,190,0.10)";
  for (let r = 30; r < 320; r += 26) {
    x.beginPath();
    x.arc(W / 2, H + 40, r, Math.PI, Math.PI * 2);
    x.stroke();
  }
  // heavy speckle/noise (muddy)
  for (let i = 0; i < 5200; i++) {
    x.fillStyle = `rgba(${faker.number.int({ min: 80, max: 160 })},${faker.number.int({ min: 150, max: 210 })},${faker.number.int({ min: 150, max: 200 })},${faker.number.float({ min: 0.02, max: 0.12 })})`;
    x.fillRect(faker.number.int({ min: 0, max: W }), faker.number.int({ min: 0, max: H }), 1, 1);
  }
  // low-contrast text (faded teal on murk)
  const ink = "rgba(180,225,215,0.62)";
  x.fillStyle = ink;
  x.font = "bold 16px DejaVu Sans";
  x.fillText("SONAR DIVE LOG // ABYSSAL ARCHIVE", 22, 34);
  x.font = "13px DejaVu Sans";
  x.fillText(`CONTACT: ${w.hullName.toUpperCase()}  (${w.vesselClass})`, 22, 60);
  jit(x, `LAT  ${w.latitude == null ? "— — —" : w.latitude.toFixed(3)}`, 30, 150, 30, "rgba(190,235,225,0.7)");
  jit(x, `LON  ${w.longitude == null ? "— — —" : w.longitude.toFixed(3)}`, 30, 200, 30, "rgba(190,235,225,0.7)");
  x.font = "11px DejaVu Sans";
  x.fillStyle = "rgba(160,210,200,0.5)";
  x.fillText(`depth ${w.depthM}m · bearing ${faker.number.int({ min: 0, max: 359 })}°`, 30, 250);
  return c.toBuffer("image/png");
}

function jit(
  x: ReturnType<ReturnType<typeof createCanvas>["getContext"]>,
  text: string, px: number, py: number, size: number, color: string
) {
  let cur = px;
  for (const ch of text) {
    const dy = faker.number.float({ min: -1.5, max: 1.5 });
    x.font = `${size + faker.number.int({ min: -1, max: 1 })}px DejaVu Sans`;
    x.fillStyle = color;
    x.fillText(ch, cur, py + dy);
    cur += x.measureText(ch).width + faker.number.float({ min: 0, max: 1 });
  }
}

function main() {
  faker.seed(48126);
  if (existsSync(SONAR)) rmSync(SONAR, { recursive: true, force: true });
  mkdirSync(SONAR, { recursive: true });
  mkdirSync(path.dirname(DATA), { recursive: true });
  const wrecks: Wreck[] = [];
  const seen = new Set<string>();
  while (wrecks.length < TOTAL) {
    const w = makeWreck();
    if (seen.has(w.uuid)) continue;
    seen.add(w.uuid);
    wrecks.push(w);
    writeFileSync(path.join(SONAR, `${w.uuid}.png`), renderSonar(w));
  }
  writeFileSync(DATA, JSON.stringify(wrecks, null, 2));
  console.log(`Generated ${wrecks.length} wrecks + sonar logs.`);
}
main();
