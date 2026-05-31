import { describe, it, expect } from "vitest";
import { assessMousePath, type MouseSample } from "./mousegate";

// A straight, constant-speed, constant-cadence line — what a naive bot produces.
function straightLine(n: number): MouseSample[] {
  const s: MouseSample[] = [];
  for (let i = 0; i < n; i++) s.push({ x: i * 10, y: i * 10, t: i * 16 });
  return s;
}

// A curved, jittery path with variable cadence — humanized "mouse wander".
function wander(n: number): MouseSample[] {
  const s: MouseSample[] = [];
  let t = 0;
  for (let i = 0; i < n; i++) {
    const x = i * 7 + (((i * 31) % 7) - 3); // advance with jitter
    const y = 200 + Math.sin(i / 2.3) * 90 + (((i * 53) % 9) - 4); // oscillating curve
    t += 12 + ((i * 53) % 40); // variable interval
    s.push({ x, y, t });
  }
  return s;
}

describe("assessMousePath", () => {
  it("rejects too few samples", () => {
    const v = assessMousePath(straightLine(5));
    expect(v.human).toBe(false);
    expect(v.signals).toContain("too-few-samples");
  });

  it("rejects an instantaneous move (no elapsed time)", () => {
    const v = assessMousePath(
      Array.from({ length: 20 }, (_, i) => ({ x: i, y: i, t: 0 }))
    );
    expect(v.human).toBe(false);
  });

  it("rejects a perfectly straight, periodic line as robotic", () => {
    const v = assessMousePath(straightLine(40));
    expect(v.human).toBe(false);
    expect(v.signals).toEqual(
      expect.arrayContaining(["too-linear"])
    );
  });

  it("accepts a jittery, variable-cadence wandering path as human", () => {
    const v = assessMousePath(wander(40));
    expect(v.human).toBe(true);
    expect(v.score).toBeGreaterThan(0.6);
  });

  it("never returns a score outside [0,1]", () => {
    for (const p of [straightLine(40), wander(40), straightLine(3)]) {
      const v = assessMousePath(p);
      expect(v.score).toBeGreaterThanOrEqual(0);
      expect(v.score).toBeLessThanOrEqual(1);
    }
  });
});
