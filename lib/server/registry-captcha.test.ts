import { describe, it, expect } from "vitest";
import { makeMathCaptcha, verifyMathCaptcha } from "./registry-captcha";
import pool from "../../data/registry-captcha.json";

const POOL = pool as { id: number; expr: string; answer: number }[];

describe("statehouse math captcha", () => {
  it("every pool entry verifies with its computed answer and rejects a wrong one", () => {
    for (const p of POOL) {
      expect(verifyMathCaptcha(String(p.id), p.answer)).toBe(true);
      expect(verifyMathCaptcha(String(p.id), p.answer + 1)).toBe(false);
    }
  });

  it("all answers are whole numbers (incl. every division)", () => {
    for (const p of POOL) expect(Number.isInteger(p.answer)).toBe(true);
    const divisions = POOL.filter((p) => p.expr.includes("÷"));
    expect(divisions.length).toBeGreaterThan(0);
    for (const d of divisions) expect(Number.isInteger(d.answer)).toBe(true);
  });

  it("covers all four operations", () => {
    const ops = new Set(POOL.map((p) => p.expr.replace(/[0-9 =?]/g, "")));
    expect(ops).toEqual(new Set(["+", "−", "×", "÷"]));
  });

  it("rejects out-of-range / non-numeric ids and answers", () => {
    expect(verifyMathCaptcha("999", 0)).toBe(false);
    expect(verifyMathCaptcha("-1", 0)).toBe(false);
    expect(verifyMathCaptcha("abc", 0)).toBe(false);
    expect(verifyMathCaptcha("0", "not-a-number")).toBe(false);
  });

  it("makeMathCaptcha returns a valid pool index + image url", () => {
    const c = makeMathCaptcha();
    expect(Number(c.captchaId)).toBeGreaterThanOrEqual(0);
    expect(Number(c.captchaId)).toBeLessThan(POOL.length);
    expect(c.url).toBe(`/challenges/statehouse/captcha/${c.captchaId}.png`);
  });
});
