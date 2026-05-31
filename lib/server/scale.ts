import "server-only";

/**
 * Per-challenge dataset sizes — the "single worker → multi-VM" ramp. Each is
 * overridable via a `<SCOPE>_COUNT` env var so organizers can dial volume to
 * their event/hardware. Geometric ramp (1k → 100k): the easy sites are a single
 * worker's afternoon; the apex sites only finish in time with concurrency / a
 * fleet of VMs — which is the whole point of the talk.
 *
 * Small/committed challenges (megacorp, salvage) read these for their gen scripts
 * at BUILD time; large/on-the-fly challenges read these at REQUEST time.
 */
const RAMP: Record<string, number> = {
  megacorp: 1_000,
  salvage: 2_000,
  syndicate: 5_000,
  casino: 10_000,
  specimen: 25_000,
  asic: 50_000,
  statehouse: 100_000,
};

export function challengeCount(scope: string): number {
  const env = process.env[`${scope.toUpperCase()}_COUNT`];
  const n = env ? Number(env) : RAMP[scope];
  return Number.isFinite(n) && n! > 0 ? Math.floor(n!) : (RAMP[scope] ?? 1_000);
}

export const RAMP_DEFAULTS = RAMP;
