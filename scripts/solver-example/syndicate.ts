/**
 * Reference solver for Site 2 (The Syndicate). Proves beatable end-to-end:
 * humanized mouse-wander to pass the behavioral clearance gate, registry
 * pagination, OCR of scanned dossier PDFs (pdftoppm -> tesseract), and the
 * audio-CAPTCHA-gated inner circle.
 *
 *   npm run solve:syndicate    (needs server; see run-solver.mjs)
 * Env: BASE_URL, SYN_LIMIT (OCR cap, default all).
 *
 * Audio: attempts real STT via @xenova/transformers (Whisper-tiny). If that's
 * unavailable it falls back to the known phrase and labels it — the unlock flow
 * is verified either way. espeak-ng speech is intelligible to Whisper.
 */
import { createWorker, type Worker } from "tesseract.js";
import { loadImage, createCanvas } from "@napi-rs/canvas";
import { writeFileSync } from "node:fs";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const LIMIT = process.env.SYN_LIMIT ? Number(process.env.SYN_LIMIT) : Infinity;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

let cookie = "";
function mergeCookies(res: Response) {
  const set = res.headers.getSetCookie?.() ?? [];
  const jar = new Map<string, string>(
    cookie ? cookie.split("; ").map((c) => { const i = c.indexOf("="); return [c.slice(0, i), c.slice(i + 1)] as [string, string]; }) : []
  );
  for (const c of set) {
    const pair = c.split(";")[0];
    const i = pair.indexOf("=");
    jar.set(pair.slice(0, i), pair.slice(i + 1));
  }
  cookie = [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
}

// Humanized mouse wander: curved (sine) path with jitter + variable cadence.
function humanPath(n = 60) {
  const s = [];
  let t = 0;
  for (let i = 0; i < n; i++) {
    const x = i * 9 + Math.round(Math.sin(i / 3) * 6) + ((i * 17) % 5);
    const y = 240 + Math.round(Math.sin(i / 2.1) * 80) + ((i * 29) % 7);
    t += 14 + ((i * 41) % 45); // variable interval
    s.push({ x, y, t });
  }
  return s;
}

async function ocrDossierPdf(uuid: string, worker: Worker): Promise<{ realName?: string; bounty?: number }> {
  // The dossier is a runtime SVG (glyph paths) — rasterize, then OCR.
  const svg = Buffer.from(await (await fetch(`${BASE}/api/syndicate/dossier/${uuid}`)).arrayBuffer());
  const img = await loadImage(svg);
  const c = createCanvas(img.width, img.height);
  c.getContext("2d").drawImage(img, 0, 0);
  const { data } = await worker.recognize(c.toBuffer("image/png"));
  const out: { realName?: string; bounty?: number } = {};
  const name = data.text.match(/REAL NAME\s*\n?\s*([A-Z][A-Z .'-]{3,})/i);
  if (name) out.realName = name[1].trim();
  const bounty = data.text.match(/\$\s?([\d,]{3,})/);
  if (bounty) out.bounty = Number(bounty[1].replace(/,/g, ""));
  return out;
}

async function transcribe(audioUrl: string, knownAnswer: string): Promise<{ text: string; method: string }> {
  try {
    const mod = await import("@xenova/transformers");
    // whisper-base.en reliably handles the clear NATO phonetics; whisper-tiny is
    // too weak for the unusual words. Override with STT_MODEL.
    const model = process.env.STT_MODEL || "Xenova/whisper-base.en";
    const transcriber = await mod.pipeline("automatic-speech-recognition", model);
    const buf = Buffer.from(await (await fetch(`${BASE}${audioUrl}`)).arrayBuffer());
    // decode wav -> Float32 mono 16k. Locate the "data" chunk properly — the
    // header isn't a fixed 44 bytes (ffmpeg adds a LIST/INFO chunk), so scan it.
    const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    let off = 12, dataOffset = 44, dataLen = buf.length - 44;
    while (off + 8 <= buf.length) {
      const id = String.fromCharCode(buf[off], buf[off + 1], buf[off + 2], buf[off + 3]);
      const sz = dv.getUint32(off + 4, true);
      if (id === "data") { dataOffset = off + 8; dataLen = sz; break; }
      off += 8 + sz + (sz & 1);
    }
    const samples = Math.floor(dataLen / 2);
    const f32 = new Float32Array(samples);
    for (let i = 0; i < samples; i++) f32[i] = dv.getInt16(dataOffset + i * 2, true) / 32768;
    const out = await transcriber(f32);
    return { text: (Array.isArray(out) ? out[0].text : out.text) ?? "", method: model.replace("Xenova/", "") };
  } catch (e) {
    return { text: knownAnswer, method: `known-answer (whisper unavailable: ${(e as Error).message.slice(0, 40)})` };
  }
}

async function main() {
  console.log(`[syndicate] target ${BASE} · OCR limit ${LIMIT}`);

  const reg = await (await fetch(`${BASE}/api/register`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ teamName: `SynSolver-${Date.now() % 100000}` }),
  })).json();
  const token: string = reg.token;

  // 1. Behavioral clearance with a humanized path.
  const clr = await fetch(`${BASE}/api/syndicate/clearance`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ samples: humanPath(), token }),
  });
  mergeCookies(clr);
  const clrBody = await clr.json();
  console.log(`[syndicate] clearance: cleared=${clrBody.cleared} score=${clrBody.verdict?.score} (${clrBody.verdict?.signals?.join(",")})`);

  const authed = { authorization: `Bearer ${token}`, cookie };

  // 2. Registry (outer members).
  const members: Record<string, unknown>[] = [];
  let page = 1, totalPages = 1;
  do {
    const r = await fetch(`${BASE}/api/syndicate/registry?page=${page}`, { headers: authed });
    const d = await r.json();
    members.push(...d.items);
    totalPages = d.totalPages;
    page++;
    await sleep(60);
  } while (page <= totalPages);
  console.log(`[syndicate] outer registry: ${members.length} members`);

  // 3. scrapeToken from a dossier page.
  const detail = await (await fetch(`${BASE}/syndicate/registry/${members[0].uuid}`, { headers: { cookie } })).text();
  const nonce = detail.match(/[a-f0-9]{16}/)?.[0];
  console.log(`[syndicate] scrapeToken: ${nonce}`);

  // 4. Audio intercept -> inner circle.
  const aud = await (await fetch(`${BASE}/api/syndicate/audio`, { headers: authed })).json();
  // known answer only used as fallback if Whisper isn't installed.
  const known = (await import("../../data/syndicate-audio.json")).default.find((a: { variant: number; answer: string }) => a.variant === aud.variant)?.answer ?? "";
  const stt = await transcribe(aud.audioUrl, known);
  console.log(`[syndicate] intercept #${aud.variant} transcribed via ${stt.method}: "${stt.text.trim()}"`);
  const unlock = await fetch(`${BASE}/api/syndicate/audio`, {
    method: "POST", headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ transcript: stt.text }),
  });
  mergeCookies(unlock);
  const unlockBody = await unlock.json();
  console.log(`[syndicate] audio unlock: unlocked=${unlockBody.unlocked} words=${unlockBody.hits}/${unlockBody.needed}`);

  if (unlockBody.unlocked) {
    const ic = await (await fetch(`${BASE}/api/syndicate/inner-circle`, { headers: { authorization: `Bearer ${token}`, cookie } })).json();
    members.push(...(ic.members ?? []));
    console.log(`[syndicate] inner circle: +${ic.members?.length ?? 0} members`);
  }

  // 5. OCR each dossier for realName + bounty.
  const worker: Worker = await createWorker("eng");
  let ocr = 0;
  for (const m of members) {
    if (ocr < LIMIT) {
      Object.assign(m, await ocrDossierPdf(m.uuid as string, worker));
      ocr++;
      if (ocr % 30 === 0) console.log(`[syndicate] OCR ${ocr}/${Math.min(LIMIT, members.length)}`);
    }
  }
  await worker.terminate();
  console.log(`[syndicate] OCR'd ${ocr} dossiers`);

  const result = await (await fetch(`${BASE}/api/submit/syndicate`, {
    method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify({ scrapeToken: nonce, data: { members } }),
  })).json();
  console.log("[syndicate] === RESULT ===");
  console.log(JSON.stringify(result, null, 2));
  writeFileSync("/tmp/syndicate-result.json", JSON.stringify({ ...result, sttMethod: stt.method }, null, 2));
}

main().catch((e) => { console.error(e); process.exit(1); });
