/**
 * Audio CAPTCHA generator for Site 2 (The Syndicate).
 *   npm run gen:syndicate
 *
 * Produces only the per-team STT gate (member records + dossiers are now
 * generated ON THE FLY — see lib/server/answer-keys/syndicate.ts):
 *   data/syndicate-audio.json                          (variant -> spoken answer)
 *   public/challenges/syndicate/audio/intercept-N.wav  (audio CAPTCHAs)
 *
 * Requires system espeak-ng + ffmpeg. Deterministic; commit the output.
 */
import { faker } from "@faker-js/faker";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, rmSync, existsSync } from "node:fs";
import path from "node:path";
import { AUDIO_VARIANTS } from "../lib/syndicate";

const ROOT = path.resolve(__dirname, "..");
const AUDIO_DATA = path.join(ROOT, "data", "syndicate-audio.json");
const AUDIO_OUT = path.join(ROOT, "public", "challenges", "syndicate", "audio");

const NATO = [
  "alpha", "bravo", "charlie", "delta", "echo", "foxtrot", "golf", "hotel",
  "india", "juliet", "kilo", "lima", "mike", "november", "oscar", "papa",
  "quebec", "romeo", "sierra", "tango", "victor", "whiskey", "yankee", "zulu",
];

function genAudio(variant: number, words: string[]) {
  const tmpRaw = `/tmp/syn-raw-${variant}.wav`;
  const out = path.join(AUDIO_OUT, `intercept-${variant}.wav`);
  // Clear, slow phonetics — solvable by Whisper/Google STT.
  const phrase = words.map((w) => w[0].toUpperCase() + w.slice(1)).join(". ") + ".";
  execFileSync("espeak-ng", ["-v", "en-us", "-s", "105", "-p", "42", "-g", "12", phrase, "-w", tmpRaw]);
  // Light "intercepted comms" colour: gentle lowpass + a faint noise bed.
  execFileSync("ffmpeg", [
    "-y", "-i", tmpRaw,
    "-f", "lavfi", "-i", "anoisesrc=color=brown:amplitude=0.012:duration=8",
    "-filter_complex",
    "[0:a]lowpass=f=4800,volume=1.6[v];[v][1:a]amix=inputs=2:duration=first:dropout_transition=0",
    "-ar", "16000", "-ac", "1", out, "-loglevel", "error",
  ]);
  rmSync(tmpRaw, { force: true });
}

function main() {
  faker.seed(770214);
  if (existsSync(AUDIO_OUT)) rmSync(AUDIO_OUT, { recursive: true, force: true });
  mkdirSync(AUDIO_OUT, { recursive: true });
  mkdirSync(path.dirname(AUDIO_DATA), { recursive: true });

  const audio = [];
  for (let v = 0; v < AUDIO_VARIANTS; v++) {
    const words = faker.helpers.arrayElements(NATO, 4);
    genAudio(v, words);
    audio.push({ variant: v, words, answer: words.join(" ") });
  }
  writeFileSync(AUDIO_DATA, JSON.stringify(audio, null, 2));
  console.log(`Generated ${AUDIO_VARIANTS} audio challenges (members + dossiers are on the fly).`);
}
main();
