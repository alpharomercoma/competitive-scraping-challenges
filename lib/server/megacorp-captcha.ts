import "server-only";
import { randomInt } from "node:crypto";
import pool from "../../data/megacorp-captcha.json";

/**
 * Signup CAPTCHA for the OmniCorp account form — a committed pool of distorted
 * code images (canvas PNG, **no API key**, fully self-hosted). The endpoint
 * serves a random one by index; the answer map stays server-only. Scrapers must
 * OCR the image (Tesseract/RapidOCR) to register — a realistic signup wall.
 */

const POOL = pool as { text: string }[];

export type Captcha = { captchaId: string; url: string };

export function makeCaptcha(): Captcha {
  const i = randomInt(0, POOL.length);
  return { captchaId: String(i), url: `/challenges/megacorp/captcha/${i}.png` };
}

function norm(s: string): string {
  return s.replace(/[^a-z0-9]/gi, "").toUpperCase();
}

export function verifyCaptcha(captchaId: string, answer: string): boolean {
  const i = Number(captchaId);
  const expected = POOL[i]?.text;
  if (!expected) return false;
  return norm(answer) === norm(expected);
}
