import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";
import { parse as parseFont, type Font } from "opentype.js";
import { mulberry32, type Rng } from "./synth";

/**
 * Runtime OCR-image renderer — produces distorted SVG at request time, so an
 * unlimited number of records can each have a unique "scanned" image with NOTHING
 * committed (the key to scaling a challenge to 100k without 100k files). Text is
 * rasterized as glyph OUTLINE PATHS (not <text>), so the string never appears in
 * the markup: a scraper must OCR it (rasterize the SVG → OCR), exactly like the
 * old committed PNGs. Pure JS (opentype.js) → safe on Vercel serverless.
 *
 * Deterministic: the same seed always yields the same image (stable for caching
 * and so a re-scrape OCRs identically).
 */

// mulberry32 is needed here but lives in synth as a local; re-derive a tiny one.
function rngFrom(seed: string): Rng {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return mulberry32((h ^ (h >>> 16)) >>> 0);
}

let FONT: Font | null = null;
function font(): Font {
  if (!FONT) {
    const buf = readFileSync(path.join(process.cwd(), "public", "fonts", "DejaVuSans.ttf"));
    FONT = parseFont(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  }
  return FONT;
}

/** Glyph-by-glyph outline path data (bypasses opentype's GSUB feature pass and
 *  lets us jitter each character for OCR-grade distortion). */
function glyphPaths(text: string, size: number, x0: number, y0: number, r: Rng): { d: string; width: number } {
  const f = font();
  const scale = size / f.unitsPerEm;
  let x = x0;
  let d = "";
  for (const ch of text) {
    const g = f.charToGlyph(ch);
    const dy = r() * 4 - 2; // vertical jitter
    const sz = size + (r() * 3 - 1.5); // size jitter
    d += g.getPath(x, y0 + dy, sz).toPathData(2) + " ";
    x += (g.advanceWidth || f.unitsPerEm * 0.5) * scale + (r() * 1.5);
  }
  return { d, width: x - x0 };
}

function speckle(r: Rng, w: number, h: number, n: number, color: string): string {
  let s = "";
  for (let i = 0; i < n; i++) {
    s += `<rect x="${(r() * w).toFixed(1)}" y="${(r() * h).toFixed(1)}" width="1" height="1" fill="${color}" opacity="${(0.03 + r() * 0.06).toFixed(2)}"/>`;
  }
  return s;
}
function wavyLine(r: Rng, w: number, h: number, color: string): string {
  let dd = `M0 ${(r() * h).toFixed(1)}`;
  for (let px = 0; px <= w; px += 14) dd += ` L${px} ${(8 + r() * (h - 16)).toFixed(1)}`;
  return `<path d="${dd}" stroke="${color}" stroke-width="1" fill="none" opacity="0.25"/>`;
}

export type StampStyle = {
  label?: string;
  bg: string;
  fg: string;
  labelColor: string;
  speckleColor: string;
  size: number; // glyph size
  noise: number; // speckle count factor
  lines?: number; // wavy distractor lines
};

export const STYLES: Record<string, StampStyle> = {
  // aged-paper email/contact stamp (statehouse agent email, megacorp recruiter email)
  paper: { bg: "#f3efe4", fg: "#1c160b", labelColor: "#5b4a2f", speckleColor: "rgb(120,100,60)", size: 24, noise: 0.02, lines: 1 },
  // clinical chart (specimen vitals)
  chart: { bg: "#0e1413", fg: "#9af7e4", labelColor: "#46c5a8", speckleColor: "rgb(120,255,210)", size: 22, noise: 0.018, lines: 2 },
  // muddy sonar log (salvage coords)
  sonar: { bg: "#0b2a2f", fg: "#a8e6d0", labelColor: "#5fae9a", speckleColor: "rgb(120,200,180)", size: 22, noise: 0.05, lines: 2 },
  // settlement receipt (asic)
  receipt: { bg: "#0c0512", fg: "#9af7e4", labelColor: "#b87aff", speckleColor: "rgb(180,90,255)", size: 24, noise: 0.03, lines: 1 },
  // CCTV "surveillance" comp slip (casino)
  slip: { bg: "#101014", fg: "#f4e3b0", labelColor: "#e9c46a", speckleColor: "rgb(255,215,120)", size: 26, noise: 0.04, lines: 0 },
  // aged dossier paper (syndicate)
  dossier: { bg: "#efe7d4", fg: "#1e1810", labelColor: "#6b5836", speckleColor: "rgb(120,100,60)", size: 24, noise: 0.03, lines: 1 },
};

/** Render a single OCR-only "scanned" value as a distorted SVG image string. */
export function renderStamp(value: string, seed: string, styleKey: keyof typeof STYLES = "paper"): string {
  const st = STYLES[styleKey];
  const r = rngFrom(seed);
  const padX = 14;
  const baselineY = st.label ? 64 : 40;
  const { d, width } = glyphPaths(value, st.size, padX, baselineY, r);
  const W = Math.ceil(width) + padX * 2;
  const H = st.label ? 92 : 60;
  const labelSvg = st.label
    ? `<text x="${padX}" y="24" font-family="monospace" font-size="11" fill="${st.labelColor}">${escapeXml(st.label)}</text>`
    : "";
  const lines = Array.from({ length: st.lines ?? 0 }, () => wavyLine(r, W, H, st.speckleColor)).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">` +
    `<rect width="100%" height="100%" fill="${st.bg}"/>` +
    speckle(r, W, H, Math.floor(W * H * st.noise), st.speckleColor) +
    lines +
    labelSvg +
    `<path d="${d}" fill="${st.fg}"/></svg>`;
}

/** Render several key:value rows (a multi-field document: receipt, slip, dossier).
 *  `opts.title` is a decorative header; `opts.watermark` is faint rotated glyph
 *  paths laid over the values (still OCR-able), like a CCTV surveillance stamp. */
export function renderRows(
  rows: [string, string][],
  seed: string,
  styleKey: keyof typeof STYLES = "receipt",
  opts: { title?: string; watermark?: string } = {}
): string {
  const st = STYLES[styleKey];
  const r = rngFrom(seed);
  const top = opts.title ? 46 : 12;
  const H = top + 16 + rows.length * 64;
  let body = "";
  let y = top + 54;
  let maxW = 240;
  for (const [k, v] of rows) {
    body += `<text x="20" y="${y - 26}" font-family="monospace" font-size="12" fill="${st.labelColor}">${escapeXml(k)}</text>`;
    const { d, width } = glyphPaths(v, st.size, 22, y, r);
    body += `<path d="${d}" fill="${st.fg}"/>`;
    maxW = Math.max(maxW, width + 44);
    y += 64;
  }
  const w = Math.ceil(maxW);
  const titleSvg = opts.title
    ? `<text x="20" y="30" font-family="monospace" font-size="15" font-weight="bold" fill="${st.labelColor}">${escapeXml(opts.title)}</text>`
    : "";
  let watermarkSvg = "";
  if (opts.watermark) {
    const wm = glyphPaths(opts.watermark, 34, 0, 0, rngFrom(seed + ":wm"));
    watermarkSvg = `<g transform="translate(${(w - wm.width) / 2} ${H / 2}) rotate(-18)" opacity="0.13"><path d="${wm.d}" fill="${st.fg}"/></g>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${H}" viewBox="0 0 ${w} ${H}">` +
    `<rect width="100%" height="100%" fill="${st.bg}"/>` +
    speckle(r, w, H, Math.floor(w * H * st.noise), st.speckleColor) +
    titleSvg + body + watermarkSvg + `</svg>`;
}

function escapeXml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Wrap an SVG string in an immutable, cacheable image response. */
export function svgResponse(svg: string): Response {
  return new Response(svg, {
    headers: { "content-type": "image/svg+xml; charset=utf-8", "cache-control": "public, max-age=31536000, immutable" },
  });
}
