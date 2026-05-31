import "server-only";

/**
 * Behavioral mouse-movement gate (Site 2 "Syndicate" clearance).
 *
 * The client records mousemove samples and posts them. We reject traffic that
 * looks scripted — instant jumps, perfectly straight paths, perfectly periodic
 * cadence — and accept humanized "mouse wander" (the technique from the talk).
 * Beatable by generating a jittery path with variable timing.
 */

export type MouseSample = { x: number; y: number; t: number };

export type MouseVerdict = {
  human: boolean;
  score: number;
  signals: string[];
  metrics: {
    samples: number;
    durationMs: number;
    straightness: number;
    directionChanges: number;
    timingCV: number;
  };
};

const MIN_SAMPLES = 15;
const MIN_DURATION = 300;
const MIN_STRAIGHTNESS = 1.15;
const MIN_DIR_CHANGES = 3;
const MIN_TIMING_CV = 0.08;

export function assessMousePath(samples: MouseSample[]): MouseVerdict {
  const signals: string[] = [];

  if (!Array.isArray(samples) || samples.length < MIN_SAMPLES) {
    return {
      human: false,
      score: 0,
      signals: ["too-few-samples"],
      metrics: { samples: samples?.length ?? 0, durationMs: 0, straightness: 0, directionChanges: 0, timingCV: 0 },
    };
  }

  const durationMs = samples[samples.length - 1].t - samples[0].t;

  let pathLength = 0;
  const intervals: number[] = [];
  let dirChanges = 0;
  let prevDx = 0;
  let prevDy = 0;
  for (let i = 1; i < samples.length; i++) {
    const dx = samples[i].x - samples[i - 1].x;
    const dy = samples[i].y - samples[i - 1].y;
    pathLength += Math.hypot(dx, dy);
    intervals.push(samples[i].t - samples[i - 1].t);
    if (i > 1) {
      if (Math.sign(dx) !== Math.sign(prevDx) && dx !== 0 && prevDx !== 0) dirChanges++;
      else if (Math.sign(dy) !== Math.sign(prevDy) && dy !== 0 && prevDy !== 0) dirChanges++;
    }
    prevDx = dx;
    prevDy = dy;
  }

  const displacement = Math.hypot(
    samples[samples.length - 1].x - samples[0].x,
    samples[samples.length - 1].y - samples[0].y
  );
  const straightness = pathLength / Math.max(displacement, 1);

  const meanInt = intervals.reduce((a, b) => a + b, 0) / intervals.length;
  const varInt = intervals.reduce((a, b) => a + (b - meanInt) ** 2, 0) / intervals.length;
  const timingCV = meanInt > 0 ? Math.sqrt(varInt) / meanInt : 0;

  // Three hard criteria gate clearance: real elapsed time, a curved (non-linear)
  // path, and non-periodic cadence. Direction changes are reported as a soft
  // signal only — a directed move toward a target is mostly monotonic.
  let passes = 0;
  const total = 3;

  if (durationMs < MIN_DURATION) signals.push("too-fast");
  else passes++;

  if (straightness < MIN_STRAIGHTNESS) signals.push("too-linear");
  else passes++;

  if (timingCV < MIN_TIMING_CV) signals.push("too-periodic");
  else passes++;

  if (dirChanges < MIN_DIR_CHANGES) signals.push("low-wander");

  const human =
    durationMs >= MIN_DURATION &&
    straightness >= MIN_STRAIGHTNESS &&
    timingCV >= MIN_TIMING_CV;

  if (human) signals.push("human-like");

  return {
    human,
    score: passes / total,
    signals,
    metrics: {
      samples: samples.length,
      durationMs,
      straightness: Number(straightness.toFixed(3)),
      directionChanges: dirChanges,
      timingCV: Number(timingCV.toFixed(3)),
    },
  };
}
