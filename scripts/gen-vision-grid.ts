/** Generator for the Specimen "biometric vision scan" CAPTCHA tiles.
 *  npm run gen:vision
 *
 *  Downloads CC0 / public-domain photos (Openverse) for a fixed set of
 *  reCAPTCHA-style categories, center-crops them to uniform square tiles served
 *  under OPAQUE hashed filenames (the category lives only in the server-side
 *  manifest, never in the URL — so a scraper can't read the answer off the path
 *  and must actually run a vision model). Then validates separability with the
 *  same CLIP model the reference solver uses, keeping only tiles whose true
 *  category is the model's confident top-1 — guaranteeing the captcha is solvable.
 *
 *  Env:
 *    VISION_PER_CATEGORY   tiles to keep per category (default 10)
 *    VISION_SKIP_VALIDATE=1  skip the CLIP separability pass (faster; less safe)
 *    VISION_MODEL          classifier (default Xenova/clip-vit-base-patch32)
 */
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync, rmSync, existsSync } from "node:fs";
import path from "node:path";

const CATEGORIES = ["bus", "traffic light", "fire hydrant", "bicycle", "boat", "cat", "clock", "airplane", "pizza"];
const PER_CATEGORY = Math.max(6, Number(process.env.VISION_PER_CATEGORY) || 10);
const FETCH_FACTOR = 2.4; // over-fetch so the CLIP filter still leaves enough
const TILE = 160;
const MODEL = process.env.VISION_MODEL || "Xenova/clip-vit-base-patch32";

const ROOT = path.resolve(__dirname, "..");
const DATA = path.join(ROOT, "data", "vision-tiles.json");
const OUT = path.join(ROOT, "public", "challenges", "specimen", "vision");
// Wikimedia API policy: send a descriptive User-Agent identifying the tool.
const UA = "greynet-challenge-gen/1.0 (https://github.com/greynet/scraping-ctf; educational CTF asset gen)";

type Manifest = { id: string; file: string; category: string; license: string; source: string; attribution: string };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Fetch with backoff retries (anonymous APIs rate-limit). */
async function fetchRetry(url: string, init: RequestInit, tries = 5): Promise<Response> {
  let last: Response | null = null;
  for (let i = 0; i < tries; i++) {
    const r = await fetch(url, init);
    if (r.ok) return r;
    last = r;
    if (r.status === 401 || r.status === 403 || r.status === 429 || r.status >= 500) {
      await sleep(800 * (i + 1));
      continue;
    }
    return r;
  }
  return last!;
}

const stripHtml = (s: string) => s.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

/** Source CC0 / public-domain photos from Wikimedia Commons (lenient, license-rich). */
async function commons(category: string, want: number): Promise<{ url: string; license: string; source: string; attribution: string }[]> {
  const gsrsearch = encodeURIComponent(`filetype:bitmap ${category}`);
  const url =
    `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${gsrsearch}` +
    `&gsrnamespace=6&gsrlimit=${Math.min(80, want * 4)}&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=400&format=json&origin=*`;
  const r = await fetchRetry(url, { headers: { "User-Agent": UA, Accept: "application/json" } });
  if (!r.ok) throw new Error(`commons ${category} -> ${r.status}`);
  const j = (await r.json()) as {
    query?: { pages?: Record<string, { title: string; imageinfo?: { url: string; thumburl?: string; descriptionurl?: string; extmetadata?: Record<string, { value: string }> }[] }> };
  };
  const pages = Object.values(j.query?.pages ?? {});
  const out: { url: string; license: string; source: string; attribution: string }[] = [];
  for (const p of pages) {
    const ii = p.imageinfo?.[0];
    if (!ii) continue;
    const lic = ii.extmetadata?.LicenseShortName?.value ?? "";
    // CC0 / public-domain only — license-safe to redistribute.
    if (!/cc0|public domain|pdm|^pd/i.test(lic)) continue;
    const src = ii.thumburl || ii.url;
    if (!src || !/\.(jpe?g)/i.test(src)) continue;
    const artist = stripHtml(ii.extmetadata?.Artist?.value ?? "unknown");
    out.push({ url: src, license: lic, source: "Wikimedia Commons", attribution: `${artist} — ${ii.descriptionurl ?? p.title}` });
  }
  return out;
}

async function toTile(buf: Buffer): Promise<Buffer | null> {
  try {
    const img = await loadImage(buf);
    const side = Math.min(img.width, img.height);
    const sx = (img.width - side) / 2;
    const sy = (img.height - side) / 2;
    const c = createCanvas(TILE, TILE);
    const x = c.getContext("2d");
    x.drawImage(img, sx, sy, side, side, 0, 0, TILE, TILE);
    return c.toBuffer("image/jpeg");
  } catch {
    return null;
  }
}

async function main() {
  if (existsSync(OUT)) rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  mkdirSync(path.dirname(DATA), { recursive: true });

  // 1) fetch + crop candidates
  const candidates: (Manifest & { _buf: Buffer })[] = [];
  for (const category of CATEGORIES) {
    const want = Math.ceil(PER_CATEGORY * FETCH_FACTOR);
    let metas: Awaited<ReturnType<typeof commons>> = [];
    try {
      metas = await commons(category, want);
    } catch (e) {
      console.warn(`! ${category}: ${(e as Error).message}`);
    }
    await sleep(250);
    let kept = 0;
    for (const m of metas) {
      if (kept >= want) break;
      try {
        await sleep(120); // be polite / stay under anonymous rate limits
        const resp = await fetchRetry(m.url, { headers: { "User-Agent": UA } }, 3);
        if (!resp.ok) continue;
        const tile = await toTile(Buffer.from(await resp.arrayBuffer()));
        if (!tile) continue;
        const id = createHash("sha1").update(m.url).digest("hex").slice(0, 16);
        candidates.push({ id, file: `${id}.jpg`, category, license: m.license, source: m.source, attribution: m.attribution, _buf: tile });
        kept++;
      } catch {
        /* skip */
      }
    }
    console.log(`fetched ${kept} candidates for "${category}"`);
  }

  if (!candidates.length) {
    console.error("No tiles fetched (network blocked?). Aborting — commit a seed set or retry with network.");
    process.exit(1);
  }

  // 2) optional CLIP separability validation
  let keep = candidates;
  if (process.env.VISION_SKIP_VALIDATE !== "1") {
    console.log(`validating separability with ${MODEL} …`);
    const { pipeline, env } = await import("@xenova/transformers");
    env.allowLocalModels = false;
    const clf = await pipeline("zero-shot-image-classification", MODEL);
    const labels = CATEGORIES.map((c) => `a photo of a ${c}`);
    const passed: typeof candidates = [];
    const confusion: Record<string, number> = {};
    for (const cand of candidates) {
      // write to a temp path the pipeline can read
      const tmp = path.join(OUT, cand.file);
      writeFileSync(tmp, cand._buf);
      const out = (await clf(tmp, labels)) as { label: string; score: number }[];
      const top = out[0];
      const wantLabel = `a photo of a ${cand.category}`;
      const topCat = top.label.replace(/^a photo of a /, "");
      const runnerUp = out[1]?.score ?? 0;
      const ok = top.label === wantLabel && top.score >= 0.45 && top.score >= 2 * runnerUp;
      if (ok) passed.push(cand);
      else {
        confusion[`${cand.category}->${topCat}`] = (confusion[`${cand.category}->${topCat}`] || 0) + 1;
        rmSync(tmp, { force: true });
      }
    }
    keep = passed;
    console.log("rejected (confused) tiles:", confusion);
  } else {
    for (const cand of keep) writeFileSync(path.join(OUT, cand.file), cand._buf);
  }

  // 3) trim to PER_CATEGORY per category + write manifest
  const byCat = new Map<string, Manifest[]>();
  for (const c of keep) {
    if (!byCat.has(c.category)) byCat.set(c.category, []);
    const list = byCat.get(c.category)!;
    if (list.length < PER_CATEGORY) list.push({ id: c.id, file: c.file, category: c.category, license: c.license, source: c.source, attribution: c.attribution });
    else rmSync(path.join(OUT, c.file), { force: true });
  }
  const manifest = [...byCat.values()].flat();
  writeFileSync(DATA, JSON.stringify(manifest, null, 2));

  const summary = Object.fromEntries([...byCat.entries()].map(([k, v]) => [k, v.length]));
  console.log(`\nKept ${manifest.length} tiles → ${OUT}`);
  console.log("per-category:", summary);
  const thin = Object.entries(summary).filter(([, n]) => n < 4);
  if (thin.length) console.warn(`! thin categories (<4 tiles): ${thin.map(([k]) => k).join(", ")} — re-run or raise VISION_PER_CATEGORY`);
}
main();
