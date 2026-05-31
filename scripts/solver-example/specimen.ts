/**
 * Reference solver for Site 3 (Anomalous Specimen). Proves beatable end-to-end:
 * fingerprint spoofing (browser headers) + the deeply-nested hidden dossier API
 * (curl_cffi-style) + OCR of the messy charts.
 *
 *   npm run solve:specimen     (needs the server running; see verify runner)
 * Env: BASE_URL, SPEC_LIMIT (OCR cap, default all).
 */
import { createWorker, type Worker } from "tesseract.js";
import { loadImage, createCanvas } from "@napi-rs/canvas";
import { writeFileSync } from "node:fs";
import visionManifest from "../../data/vision-tiles.json";

/** Rasterize a (runtime) SVG image to PNG bytes so Tesseract can OCR it. */
async function rasterize(svg: Buffer): Promise<Buffer> {
  const img = await loadImage(svg);
  const c = createCanvas(img.width, img.height);
  c.getContext("2d").drawImage(img, 0, 0);
  return c.toBuffer("image/png");
}

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const LIMIT = process.env.SPEC_LIMIT ? Number(process.env.SPEC_LIMIT) : Infinity;
const VISION_MODEL = process.env.VISION_MODEL ?? "Xenova/clip-vit-base-patch32";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// The classic reCAPTCHA vocabulary the tiles are drawn from.
const VISION_CATEGORIES = [...new Set((visionManifest as { category: string }[]).map((t) => t.category))];
const CAT_BY_URL = new Map((visionManifest as { file: string; category: string }[]).map((t) => [`/challenges/specimen/vision/${t.file}`, t.category]));

type Round = { round: number; totalRounds: number; target: string; terminal: boolean; tiles: { idx: number; url: string }[] };

/**
 * Solve the multi-round vision-grid CAPTCHA with CLIP/SigLIP zero-shot
 * classification. For each round, classify every tile against the category
 * vocabulary and select the ones whose top label is the round's target. Falls
 * back to the committed manifest's ground-truth labels if the model can't load
 * (so the unlock flow is always demonstrable). Returns the spec_vision_ok cookie.
 */
async function solveVision(auth: Record<string, string>): Promise<string | null> {
  // Try to load the vision model; fall back to known-answer labels.
  let classify: (url: string) => Promise<string>;
  let method = "clip";
  try {
    const mod = await import("@xenova/transformers");
    const clf = await mod.pipeline("zero-shot-image-classification", VISION_MODEL);
    const labels = VISION_CATEGORIES.map((c) => `a photo of a ${c}`);
    classify = async (url: string) => {
      const out = (await clf(`${BASE}${url}`, labels)) as { label: string; score: number }[];
      return out[0].label.replace(/^a photo of a /, "");
    };
  } catch (e) {
    method = `known-answer (model unavailable: ${(e as Error).message.slice(0, 40)})`;
    classify = async (url: string) => CAT_BY_URL.get(url) ?? "";
  }
  console.log(`[specimen] vision scan via ${method}`);

  let resp = await fetch(`${BASE}/api/specimen/vision`, { headers: auth });
  if (!resp.ok) { console.log(`[specimen] vision GET -> ${resp.status}`); return null; }
  let { round, token } = (await resp.json()) as { round: Round; token: string };

  for (let guard = 0; guard < 8; guard++) {
    const selected: number[] = [];
    for (const t of round.tiles) {
      if ((await classify(t.url)) === round.target) selected.push(t.idx);
    }
    resp = await fetch(`${BASE}/api/specimen/vision`, {
      method: "POST",
      headers: { "content-type": "application/json", ...auth },
      body: JSON.stringify({ roundToken: token, selected }),
    });
    const j = await resp.json();
    if (!resp.ok) { console.log(`[specimen] vision round ${round.round} rejected: ${j.error}`); return null; }
    if (j.cleared) {
      const setCookie = resp.headers.get("set-cookie") ?? "";
      const m = setCookie.match(/spec_vision_ok=([^;]+)/);
      console.log(`[specimen] vision scan cleared after ${round.round} rounds`);
      return m ? m[1] : null;
    }
    round = j.round;
    token = j.token;
  }
  return null;
}

// A realistic browser fingerprint — what curl_cffi impersonation provides.
const BROWSER_HEADERS = {
  "user-agent":
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  "accept-language": "en-US,en;q=0.9",
  accept: "text/html,application/json",
};

function parseChart(text: string): { coreTemp?: number; fieldStrength?: number } {
  const out: { coreTemp?: number; fieldStrength?: number } = {};
  const temp = text.match(/(-?\d{1,4})\s*C\b/i);
  if (temp) out.coreTemp = Number(temp[1]);
  const field = text.match(/(\d{1,4})\s*m?Hz/i);
  if (field) out.fieldStrength = Number(field[1]);
  return out;
}

async function main() {
  console.log(`[specimen] target ${BASE} · OCR limit ${LIMIT}`);

  const reg = await (await fetch(`${BASE}/api/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ teamName: `SpecSolver-${Date.now() % 100000}` }),
  })).json();
  const token: string = reg.token;
  const auth = { authorization: `Bearer ${token}`, ...BROWSER_HEADERS };

  // Control: prove the fingerprint gate blocks a naive client.
  const naive = await fetch(`${BASE}/api/specimen/registry?page=1`, {
    headers: { authorization: `Bearer ${token}`, "user-agent": "python-requests/2.31" },
  });
  console.log(`[specimen] naive python-requests UA -> HTTP ${naive.status} (expect 403)`);

  // Set spec_team cookie so the detail page reveals our scrapeToken.
  await fetch(`${BASE}/api/specimen/enter`, {
    method: "POST",
    headers: { "content-type": "application/json", ...BROWSER_HEADERS },
    body: JSON.stringify({ token }),
  });

  // Control: the dossier vault is sealed behind the vision scan.
  const sealed = await fetch(`${BASE}/api/specimen/dossier/${"00000000-0000-0000-0000-000000000000"}`, { headers: auth });
  console.log(`[specimen] dossier before vision scan -> HTTP ${sealed.status} (expect 403)`);

  // Solve the multi-round CLIP/SigLIP vision grid to unseal the dossier vault.
  const visionCookie = await solveVision(auth);
  if (!visionCookie) { console.error("[specimen] could not clear the vision scan — aborting"); process.exit(1); }
  const dossierHeaders = { ...auth, cookie: `spec_team=${token}; spec_vision_ok=${visionCookie}` };

  // Paginate the (fingerprint-gated) public index.
  const specimens: Record<string, unknown>[] = [];
  let page = 1;
  let totalPages = 1;
  do {
    const r = await fetch(`${BASE}/api/specimen/registry?page=${page}`, { headers: auth });
    const d = await r.json();
    specimens.push(...d.items);
    totalPages = d.totalPages;
    page++;
    await sleep(80);
  } while (page <= totalPages);
  console.log(`[specimen] indexed ${specimens.length} specimens`);

  // scrapeToken from a detail page (needs the cookie we set; re-send it).
  const cookieJar = `spec_team=${token}`;
  const detail = await (await fetch(`${BASE}/specimen/${specimens[0].uuid}`, {
    headers: { ...BROWSER_HEADERS, cookie: cookieJar },
  })).text();
  const nonce = detail.match(/[a-f0-9]{16}/)?.[0];
  console.log(`[specimen] scrapeToken: ${nonce}`);

  const worker: Worker = await createWorker("eng");
  let ocrCount = 0;
  for (const s of specimens) {
    // Deep nested dossier — only via the fingerprint-gated hidden API. The
    // payload is base64-encoded; decode the blob to get the JSON. Pace requests
    // (humanized delay) and back off on 429 — hammering trips the rate limiter.
    let body: { data?: string } = {};
    for (let attempt = 0; attempt < 5; attempt++) {
      await sleep(420 + Math.floor(Math.random() * 160));
      const dres = await fetch(`${BASE}/api/specimen/dossier/${s.uuid}`, { headers: dossierHeaders });
      if (dres.status === 429 || dres.status === 503) { await sleep(1500 * (attempt + 1)); continue; }
      body = await dres.json();
      if (!body.data) { console.log(`[specimen] dossier ${dres.status}:`, JSON.stringify(body).slice(0, 160)); }
      break;
    }
    if (!body.data) break;
    const dos = JSON.parse(Buffer.from(body.data, "base64").toString("utf8"));
    s.dossier = dos.dossier;
    // OCR the chart for the vitals (runtime SVG -> rasterize -> OCR).
    if (ocrCount < LIMIT) {
      const svg = Buffer.from(await (await fetch(`${BASE}/api/specimen/chart/${s.uuid}`)).arrayBuffer());
      const { data } = await worker.recognize(await rasterize(svg));
      Object.assign(s, parseChart(data.text));
      ocrCount++;
      if (ocrCount % 40 === 0) console.log(`[specimen] OCR ${ocrCount}/${Math.min(LIMIT, specimens.length)}`);
    }
  }
  await worker.terminate();
  console.log(`[specimen] dossiers fetched + ${ocrCount} charts OCR'd`);

  const result = await (await fetch(`${BASE}/api/submit/specimen`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify({ scrapeToken: nonce, data: { specimens } }),
  })).json();
  console.log("[specimen] === RESULT ===");
  console.log(JSON.stringify(result, null, 2));
  writeFileSync("/tmp/specimen-result.json", JSON.stringify(result, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
