// Standalone proof that the audio CAPTCHAs are Whisper-solvable (no server).
import { pipeline } from "@xenova/transformers";
import { readFileSync } from "node:fs";

const audio = JSON.parse(readFileSync("data/syndicate-audio.json", "utf8"));

function wavToF32(buf) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const off = 44; // standard PCM16 header
  const n = (buf.length - off) / 2;
  const f = new Float32Array(n);
  for (let i = 0; i < n; i++) f[i] = dv.getInt16(off + i * 2, true) / 32768;
  return f;
}

const asr = await pipeline("automatic-speech-recognition", "Xenova/whisper-tiny.en");

for (const v of [0, 1, 2]) {
  const buf = readFileSync(`public/challenges/syndicate/audio/intercept-${v}.wav`);
  const out = await asr(wavToF32(buf));
  console.log(`intercept-${v}: expected "${audio[v].answer}"  ->  whisper "${out.text.trim().toLowerCase()}"`);
}
console.log("proof-audio done");
