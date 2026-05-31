import { describe, it, expect } from "vitest";
import { stealthGrade } from "./stealth";

function series(start: number, intervals: number[]): number[] {
  const ts = [start];
  for (const iv of intervals) ts.push(ts[ts.length - 1] + iv);
  return ts;
}

describe("stealthGrade", () => {
  it("is neutral when there are too few samples to judge", () => {
    const r = stealthGrade([1000, 2000, 3000], 0);
    expect(r.score).toBeCloseTo(0.8, 5);
    expect(r.signals).toContain("insufficient-data");
  });

  it("rewards human-like jittery pacing with a high score", () => {
    const ts = series(0, [1200, 2600, 900, 3100, 1700, 2200, 1400, 2900]);
    const r = stealthGrade(ts, 0);
    expect(r.score).toBeGreaterThan(0.8);
  });

  it("penalizes perfectly periodic (robotic) traffic", () => {
    const ts = series(0, Array(10).fill(1000)); // exactly 1s apart
    const r = stealthGrade(ts, 0);
    expect(r.score).toBeLessThan(0.5);
    expect(r.signals).toContain("too-periodic");
  });

  it("heavily penalizes hammering (sub-250ms intervals)", () => {
    const ts = series(0, Array(20).fill(40)); // 40ms apart
    const r = stealthGrade(ts, 0);
    expect(r.score).toBeLessThan(0.3);
    expect(r.signals).toContain("hammering");
  });

  it("docks score for each circuit-breaker trip", () => {
    const ts = series(0, [1200, 2600, 900, 3100, 1700, 2200, 1400]);
    const clean = stealthGrade(ts, 0).score;
    const tripped = stealthGrade(ts, 3).score;
    expect(tripped).toBeLessThan(clean);
    expect(stealthGrade(ts, 3).signals).toContain("breaker-trips");
  });

  it("never returns a score outside [0,1]", () => {
    const ts = series(0, Array(30).fill(10));
    const r = stealthGrade(ts, 10);
    expect(r.score).toBeGreaterThanOrEqual(0);
    expect(r.score).toBeLessThanOrEqual(1);
  });

  it("assigns a letter grade consistent with the score", () => {
    expect(stealthGrade(series(0, [1200, 2600, 900, 3100, 1700, 2200, 1400, 2900]), 0).grade).toMatch(/[AB]/);
    expect(stealthGrade(series(0, Array(20).fill(40)), 0).grade).toMatch(/[DF]/);
  });
});
