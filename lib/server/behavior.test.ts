import { describe, it, expect } from "vitest";
import { assessBehavior, type Behavior } from "./behavior";
import type { MouseSample } from "./mousegate";

function wander(n = 40): MouseSample[] {
  const s: MouseSample[] = [];
  let t = 0;
  for (let i = 0; i < n; i++) {
    const x = i * 7 + (((i * 31) % 7) - 3);
    const y = 200 + Math.sin(i / 2.3) * 90 + (((i * 53) % 9) - 4);
    t += 12 + ((i * 53) % 40);
    s.push({ x, y, t });
  }
  return s;
}

describe("assessBehavior (floor-surveillance gate)", () => {
  const reqs = { needMouse: true, minScrolls: 5, minDwellMs: 4000 };

  it("passes when mouse is human + enough scrolling + idle dwell", () => {
    const b: Behavior = { mouse: wander(), scrolls: 8, dwellMs: 6000 };
    expect(assessBehavior(b, reqs).ok).toBe(true);
  });

  it("fails when the visitor barely dwelled (no idle reading)", () => {
    const b: Behavior = { mouse: wander(), scrolls: 8, dwellMs: 500 };
    const v = assessBehavior(b, reqs);
    expect(v.ok).toBe(false);
    expect(v.signals).toContain("no-idle");
  });

  it("fails when there was no scrolling", () => {
    const v = assessBehavior({ mouse: wander(), scrolls: 0, dwellMs: 6000 }, reqs);
    expect(v.ok).toBe(false);
    expect(v.signals).toContain("no-scroll");
  });

  it("fails when mouse motion is scripted/linear", () => {
    const linear: MouseSample[] = Array.from({ length: 40 }, (_, i) => ({ x: i * 10, y: i * 10, t: i * 16 }));
    expect(assessBehavior({ mouse: linear, scrolls: 8, dwellMs: 6000 }, reqs).ok).toBe(false);
  });

  it("supports hover-only requirements (deep-sea tables)", () => {
    const reqsHover = { minHovers: 3, minDwellMs: 1000 };
    expect(assessBehavior({ hovers: 4, dwellMs: 2000 }, reqsHover).ok).toBe(true);
    expect(assessBehavior({ hovers: 1, dwellMs: 2000 }, reqsHover).ok).toBe(false);
  });
});
