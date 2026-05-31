/** Generator for the Statehouse registry math CAPTCHA. npm run gen:statehouse-captcha
 *  A committed pool of distorted arithmetic images (+ − × ÷, whole-number
 *  results). Solvers must OCR the operands + operator, then COMPUTE the answer —
 *  a realistic "older gov form" captcha. Answer map stays server-only. */
import { faker } from "@faker-js/faker";
import { createCanvas } from "@napi-rs/canvas";
import { mkdirSync, writeFileSync, rmSync, existsSync } from "node:fs";
import path from "node:path";

const TOTAL = 60;
const ROOT = path.resolve(__dirname, "..");
const DATA = path.join(ROOT, "data", "registry-captcha.json");
const OUT = path.join(ROOT, "public", "challenges", "statehouse", "captcha");

type Op = "+" | "−" | "×" | "÷";
const OPS: Op[] = ["+", "−", "×", "÷"];

/** Build one problem with a whole-number answer. Division picks the answer
 *  first, then a = answer * b, so quotients are always integers. */
function makeProblem(): { expr: string; answer: number } {
  const op = OPS[faker.number.int({ min: 0, max: OPS.length - 1 })];
  let a: number, b: number, answer: number;
  switch (op) {
    case "+":
      a = faker.number.int({ min: 11, max: 89 });
      b = faker.number.int({ min: 11, max: 89 });
      answer = a + b;
      break;
    case "−":
      a = faker.number.int({ min: 30, max: 99 });
      b = faker.number.int({ min: 5, max: a - 1 });
      answer = a - b;
      break;
    case "×":
      a = faker.number.int({ min: 3, max: 12 });
      b = faker.number.int({ min: 3, max: 12 });
      answer = a * b;
      break;
    case "÷":
      b = faker.number.int({ min: 2, max: 9 });
      answer = faker.number.int({ min: 2, max: 12 });
      a = answer * b; // guarantees a whole quotient
      break;
  }
  return { expr: `${a} ${op} ${b} = ?`, answer };
}

/** Render the equation as a distorted, OCR-readable image. */
function render(expr: string): Buffer {
  const W = 280, H = 96;
  const c = createCanvas(W, H);
  const x = c.getContext("2d");
  x.fillStyle = "#eef2f7";
  x.fillRect(0, 0, W, H);
  // light speckle + a couple of wavy strokes — readable by Tesseract, image-only
  for (let i = 0; i < 110; i++) {
    x.fillStyle = `rgba(40,60,100,${faker.number.float({ min: 0.03, max: 0.08 })})`;
    x.fillRect(faker.number.int({ min: 0, max: W }), faker.number.int({ min: 0, max: H }), 1, 1);
  }
  x.strokeStyle = "rgba(30,50,90,0.25)";
  x.lineWidth = 1;
  for (let s = 0; s < 2; s++) {
    x.beginPath();
    x.moveTo(0, faker.number.int({ min: 20, max: 76 }));
    for (let px = 0; px <= W; px += 12) x.lineTo(px, faker.number.int({ min: 18, max: 78 }));
    x.stroke();
  }
  // jittered glyphs
  let cur = 22;
  for (const ch of expr) {
    const dy = faker.number.float({ min: -3, max: 3 });
    x.font = `bold ${36 + faker.number.int({ min: -2, max: 2 })}px DejaVu Sans`;
    x.fillStyle = "#10243f";
    x.fillText(ch, cur, 60 + dy);
    cur += x.measureText(ch).width + faker.number.float({ min: 1, max: 3 });
  }
  return c.toBuffer("image/png");
}

function main() {
  faker.seed(770077);
  if (existsSync(OUT)) rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  mkdirSync(path.dirname(DATA), { recursive: true });

  const pool: { id: number; expr: string; answer: number }[] = [];
  for (let i = 0; i < TOTAL; i++) {
    const { expr, answer } = makeProblem();
    writeFileSync(path.join(OUT, `${i}.png`), render(expr));
    pool.push({ id: i, expr, answer });
  }
  writeFileSync(DATA, JSON.stringify(pool, null, 2));
  const ops = pool.reduce((m, p) => ((m[p.expr.replace(/[0-9 =?]/g, "")] = (m[p.expr.replace(/[0-9 =?]/g, "")] || 0) + 1), m), {} as Record<string, number>);
  console.log(`Generated ${pool.length} math captchas → ${OUT}`);
  console.log("op distribution:", ops);
}
main();
