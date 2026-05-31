/** Generates the OmniCorp signup CAPTCHA pool. npm run gen:captcha
 * A pool of distorted 5-char codes (canvas PNG — OCR-solvable, no API key).
 * The endpoint serves a random one; the answer map is server-only. */
import { faker } from "@faker-js/faker";
import { createCanvas } from "@napi-rs/canvas";
import { mkdirSync, writeFileSync, rmSync, existsSync } from "node:fs";
import path from "node:path";

const POOL = 80;
const ROOT = path.resolve(__dirname, "..");
const DATA = path.join(ROOT, "data", "megacorp-captcha.json");
const DIR = path.join(ROOT, "public", "challenges", "megacorp", "captcha");
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no ambiguous 0O1IL

function render(text: string): Buffer {
  const W = 220, H = 80;
  const c = createCanvas(W, H);
  const x = c.getContext("2d");
  x.fillStyle = "#f3f1ea";
  x.fillRect(0, 0, W, H);
  for (let i = 0; i < 140; i++) {
    x.fillStyle = `rgba(40,40,60,${faker.number.float({ min: 0.05, max: 0.12 })})`;
    x.fillRect(faker.number.int({ min: 0, max: W }), faker.number.int({ min: 0, max: H }), 1, 1);
  }
  x.strokeStyle = "rgba(60,60,90,0.3)";
  for (let s = 0; s < 2; s++) {
    x.beginPath();
    for (let px = 0; px < W; px += 10) x.lineTo(px, H / 2 + Math.sin(px / 16 + s) * 12 + faker.number.int({ min: -4, max: 4 }));
    x.stroke();
  }
  let cur = 24;
  for (const ch of text) {
    x.save();
    x.translate(cur, 54 + faker.number.float({ min: -4, max: 4 }));
    x.rotate(faker.number.float({ min: -0.2, max: 0.2 }));
    x.font = "bold 40px DejaVu Sans";
    x.fillStyle = "#262433";
    x.fillText(ch, 0, 0);
    x.restore();
    cur += 36;
  }
  return c.toBuffer("image/png");
}

function main() {
  faker.seed(556677);
  if (existsSync(DIR)) rmSync(DIR, { recursive: true, force: true });
  mkdirSync(DIR, { recursive: true });
  mkdirSync(path.dirname(DATA), { recursive: true });
  const pool: { text: string }[] = [];
  for (let i = 0; i < POOL; i++) {
    let t = "";
    for (let k = 0; k < 5; k++) t += ALPHABET[faker.number.int({ min: 0, max: ALPHABET.length - 1 })];
    pool.push({ text: t });
    writeFileSync(path.join(DIR, `${i}.png`), render(t));
  }
  writeFileSync(DATA, JSON.stringify(pool, null, 2));
  console.log(`Generated ${POOL} signup captchas.`);
}
main();
