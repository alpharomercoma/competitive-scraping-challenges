import "server-only";

/**
 * Thematic origin latency. Real targets aren't instant — and several of ours
 * are explicitly "slow" (the deep-sea low-bandwidth sonar archive, the ASIC
 * marketplace's erratic stagger). A modest, jittered server-side delay adds
 * realism and rewards concurrency + backoff over a hammering single worker,
 * without threatening Vercel's maxDuration.
 *
 * Tunable via LATENCY_SCALE (default 1; set 0 to disable for tests/CI).
 */

// [baseMs, jitterMs] per scope — deliberately clunky (real sites are NOT instant
// like Next). Big jitter so timing is unpredictable; single-threaded scraping
// hurts (motivating concurrency), and the full-screen spinner makes it visceral.
const PROFILES: Record<string, [number, number]> = {
  salvage: [1400, 1300], // low-bandwidth oceanic servers — slowest (~1.4–2.7s)
  asic: [1100, 1400], // sealed/encrypted detail — heavy (~1.1–2.5s)
  casino: [800, 1100], // live action
  specimen: [700, 1000],
  syndicate: [600, 900],
  megacorp: [500, 800],
};
const DEFAULT: [number, number] = [300, 500];
const CAP_MS = 2800;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function originLatency(scope: string): Promise<number> {
  const scale = process.env.LATENCY_SCALE !== undefined ? Number(process.env.LATENCY_SCALE) : 1;
  if (!scale || Number.isNaN(scale)) return 0;
  const [base, jitter] = PROFILES[scope] ?? DEFAULT;
  const ms = Math.min(CAP_MS, (base + Math.random() * jitter) * scale);
  await sleep(ms);
  return Math.round(ms);
}
