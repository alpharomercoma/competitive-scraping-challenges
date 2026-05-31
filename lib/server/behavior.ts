import "server-only";
import { assessMousePath, type MouseSample } from "./mousegate";

/**
 * Behavioral gate generalizing the mouse-wander check to full "human
 * orchestration": humanized mouse motion + scrolling + idle dwell (reading) +
 * hovering. Used by the casino "floor surveillance" gate and deep-sea
 * hover-to-load tables. Beatable by emulating scroll/idle/hover with Playwright.
 */

export type Behavior = {
  mouse?: MouseSample[];
  scrolls?: number;
  dwellMs?: number;
  hovers?: number;
};

export type BehaviorReqs = {
  needMouse?: boolean;
  minScrolls?: number;
  minDwellMs?: number;
  minHovers?: number;
};

export type BehaviorVerdict = { ok: boolean; score: number; signals: string[] };

export function assessBehavior(b: Behavior, reqs: BehaviorReqs): BehaviorVerdict {
  const signals: string[] = [];
  const checks: boolean[] = [];

  if (reqs.needMouse) {
    const m = assessMousePath(b.mouse ?? []);
    checks.push(m.human);
    if (!m.human) signals.push(`mouse:${m.signals.join("/")}`);
  }
  if (reqs.minScrolls != null) {
    const ok = (b.scrolls ?? 0) >= reqs.minScrolls;
    checks.push(ok);
    if (!ok) signals.push("no-scroll");
  }
  if (reqs.minDwellMs != null) {
    const ok = (b.dwellMs ?? 0) >= reqs.minDwellMs;
    checks.push(ok);
    if (!ok) signals.push("no-idle");
  }
  if (reqs.minHovers != null) {
    const ok = (b.hovers ?? 0) >= reqs.minHovers;
    checks.push(ok);
    if (!ok) signals.push("no-hover");
  }

  const passed = checks.filter(Boolean).length;
  const ok = checks.length > 0 && passed === checks.length;
  if (ok) signals.push("human-like");
  return { ok, score: checks.length ? passed / checks.length : 0, signals };
}
