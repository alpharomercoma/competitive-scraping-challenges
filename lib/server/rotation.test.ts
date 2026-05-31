import { describe, it, expect } from "vitest";
import { rotationGate, ROTATION_THRESHOLD } from "./rotation";

describe("rotationGate (forces proxy rotation, fairly)", () => {
  it("allows up to the threshold of hits from one (team, IP)", async () => {
    for (let i = 0; i < ROTATION_THRESHOLD; i++) {
      const r = await rotationGate("test-a", "teamX", "9.9.9.1");
      expect(r.ok).toBe(true);
    }
  });

  it("blocks the SAME (team, IP) once the budget is spent — rotate to continue", async () => {
    for (let i = 0; i < ROTATION_THRESHOLD; i++) await rotationGate("test-b", "teamX", "9.9.9.2");
    const r = await rotationGate("test-b", "teamX", "9.9.9.2");
    expect(r.ok).toBe(false);
    expect(r.status).toBe(429);
    expect(r.reason).toMatch(/rotate/i);
  });

  it("a DIFFERENT IP (rotated proxy) with the same token gets a fresh budget", async () => {
    for (let i = 0; i < ROTATION_THRESHOLD + 3; i++) await rotationGate("test-c", "teamX", "9.9.9.3");
    const rotated = await rotationGate("test-c", "teamX", "9.9.9.99"); // new proxy IP
    expect(rotated.ok).toBe(true);
  });

  it("does NOT collateral-damage another team sharing the same IP (NAT-safe)", async () => {
    for (let i = 0; i < ROTATION_THRESHOLD + 3; i++) await rotationGate("test-d", "teamA", "10.0.0.1");
    const otherTeam = await rotationGate("test-d", "teamB", "10.0.0.1"); // same venue IP, different team
    expect(otherTeam.ok).toBe(true);
  });
});
