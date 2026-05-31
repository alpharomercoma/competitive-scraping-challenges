import "server-only";
import { randomInt } from "node:crypto";
import pool from "../../data/registry-captcha.json";
import { mathCaptchaPath } from "../statehouse";

/**
 * Statehouse registry math CAPTCHA — a committed pool of distorted arithmetic
 * images (canvas PNG, **no API key**). The endpoint serves a random one; the
 * answer map stays server-only. A scraper must OCR the operands + operator
 * (Tesseract/RapidOCR) and COMPUTE the result to clear the search gate — a
 * realistic "older gov form" captcha varied across + − × ÷ (whole numbers).
 */

const POOL = pool as { id: number; expr: string; answer: number }[];

export type MathCaptcha = { captchaId: string; url: string };

export function makeMathCaptcha(): MathCaptcha {
  const i = randomInt(0, POOL.length);
  return { captchaId: String(i), url: mathCaptchaPath(i) };
}

export function verifyMathCaptcha(captchaId: unknown, answer: unknown): boolean {
  const i = Number(captchaId);
  if (!Number.isInteger(i) || i < 0 || i >= POOL.length) return false;
  const expected = POOL[i].answer;
  return Number(answer) === expected;
}
