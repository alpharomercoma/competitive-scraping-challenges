/**
 * Reference solver for Site 7 (Statehouse Business Registry). Proves beatable
 * end-to-end: US-geo (proxy/debug header) + arithmetic OCR CAPTCHA (OCR the
 * operands+operator, compute) + ASP.NET __VIEWSTATE/__doPostBack pagination
 * (scrape the hidden fields, re-POST them) + registered-agent EMAIL OCR.
 *
 *   npm run solve:statehouse     (needs the server running; ALLOW_GEO_DEBUG=1)
 * Env: BASE_URL, REG_LIMIT (detail/OCR cap, default all).
 */
import { createWorker, type Worker } from "tesseract.js";
import { loadImage, createCanvas } from "@napi-rs/canvas";
import { writeFileSync } from "node:fs";

/** Rasterize a (runtime) SVG image to PNG bytes so Tesseract can OCR it. */
async function rasterize(svg: Buffer): Promise<Buffer> {
  const img = await loadImage(svg);
  const c = createCanvas(img.width, img.height);
  c.getContext("2d").drawImage(img, 0, 0);
  return c.toBuffer("image/png");
}

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const LIMIT = process.env.REG_LIMIT ? Number(process.env.REG_LIMIT) : Infinity;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const BROWSER_HEADERS = {
  "user-agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  "accept-language": "en-US,en;q=0.9",
  "x-debug-country": "US", // honored only when ALLOW_GEO_DEBUG=1 (real client uses a US proxy)
};

const unescapeHtml = (s: string) =>
  s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");

function cookieHeader(jar: Record<string, string>): string {
  return Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; ");
}
function captureCookies(res: Response, jar: Record<string, string>) {
  const sc = res.headers.get("set-cookie");
  if (!sc) return;
  for (const m of sc.matchAll(/(\breg_team|reg_math_ok)=([^;]+)/g)) jar[m[1]] = m[2];
}

/** OCR an arithmetic captcha image and compute its whole-number answer. */
function parseEquation(text: string): number | null {
  const t = text.replace(/\s+/g, "");
  const m = t.match(/(\d+)\s*([+\-−x×*/÷:])\s*(\d+)/);
  if (!m) return null;
  const a = Number(m[1]), b = Number(m[3]);
  switch (m[2]) {
    case "+": return a + b;
    case "-": case "−": return a - b;
    case "x": case "×": case "*": return a * b;
    case "/": case "÷": case ":": return b !== 0 && a % b === 0 ? a / b : null;
  }
  return null;
}

async function clearCaptcha(worker: Worker, jar: Record<string, string>): Promise<boolean> {
  for (let attempt = 0; attempt < 8; attempt++) {
    const c = await (await fetch(`${BASE}/api/statehouse/captcha`, { headers: BROWSER_HEADERS })).json();
    const png = Buffer.from(await (await fetch(`${BASE}${c.url}`)).arrayBuffer());
    const { data } = await worker.recognize(png);
    const answer = parseEquation(data.text);
    if (answer === null) { await sleep(50); continue; } // unreadable — fetch another
    const r = await fetch(`${BASE}/api/statehouse/captcha`, {
      method: "POST",
      headers: { "content-type": "application/json", ...BROWSER_HEADERS },
      body: JSON.stringify({ captchaId: c.captchaId, answer }),
    });
    if (r.ok) { captureCookies(r, jar); console.log(`[statehouse] captcha solved: "${data.text.trim()}" = ${answer}`); return true; }
  }
  return false;
}

const hidden = (html: string, name: string) =>
  html.match(new RegExp(`name="${name}"\\s+value="([^"]*)"`))?.[1] ?? "";

/** Parse the results table rows from one postback page. */
function parseRows(html: string): Record<string, string>[] {
  const rows: Record<string, string>[] = [];
  for (const m of html.matchAll(/<tr>\s*<td><a href="\/statehouse\/([^"]+)">[^<]+<\/a><\/td>\s*<td>([^<]*)<\/td><td>([^<]*)<\/td>\s*<td class="st">([^<]*)<\/td><td>([^<]*)<\/td><\/tr>/g)) {
    rows.push({
      businessId: m[1],
      name: unescapeHtml(m[2]),
      type: unescapeHtml(m[3]),
      status: unescapeHtml(m[4]),
      formationDate: m[5],
    });
  }
  return rows;
}

async function main() {
  console.log(`[statehouse] target ${BASE} · detail/OCR limit ${LIMIT}`);
  const jar: Record<string, string> = {};

  const reg = await (await fetch(`${BASE}/api/register`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ teamName: `RegSolver-${Date.now() % 100000}` }),
  })).json();
  const token: string = reg.token;
  const auth = { authorization: `Bearer ${token}`, ...BROWSER_HEADERS };

  // Activate filer credential (reg_team cookie).
  captureCookies(await fetch(`${BASE}/api/statehouse/enter`, {
    method: "POST", headers: { "content-type": "application/json", ...BROWSER_HEADERS },
    body: JSON.stringify({ token }),
  }), jar);

  const worker: Worker = await createWorker("eng");
  await worker.setParameters({ tessedit_char_whitelist: "0123456789+-x×*/÷:=? " });

  // Control: search before clearing the captcha.
  const blocked = await fetch(`${BASE}/api/statehouse/search`, {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", ...auth },
    body: "txtBusinessName=&SearchType=StartsWith&ddlNameType=Business+Name",
  });
  console.log(`[statehouse] search before captcha -> HTTP ${blocked.status} (expect 403)`);

  if (!(await clearCaptcha(worker, jar))) { console.error("[statehouse] could not OCR a captcha"); process.exit(1); }

  // Fresh search (browse all), then page through via __doPostBack.
  const headers = { "content-type": "application/x-www-form-urlencoded", ...auth, cookie: cookieHeader(jar) };
  let html = await (await fetch(`${BASE}/api/statehouse/search`, {
    method: "POST", headers, body: "txtBusinessName=&SearchType=StartsWith&ddlNameType=Business+Name",
  })).text();

  const entities: Record<string, string>[] = [];
  const seen = new Set<string>();
  let lastPage = 1;
  let body = "";
  for (let guard = 0; guard < 20000; guard++) {
    const rows = parseRows(html);
    for (const row of rows) if (!seen.has(row.businessId)) { seen.add(row.businessId); entities.push(row); }
    const pm = html.match(/page <b>(\d+)<\/b> of <b>(\d+)<\/b>/);
    if (pm) {
      lastPage = Number(pm[2]);
      if (Number(pm[1]) >= lastPage) break; // reached the last page
      // Re-POST the scraped __VIEWSTATE / __EVENTVALIDATION to turn the page.
      body = new URLSearchParams({
        __VIEWSTATE: hidden(html, "__VIEWSTATE"),
        __EVENTVALIDATION: hidden(html, "__EVENTVALIDATION"),
        __EVENTARGUMENT: "Page$Next",
      }).toString();
    } else if (!body) {
      break; // never got a valid first page
    }
    // Paced postback with backoff (hammering trips the rate limiter).
    let ok = false;
    for (let attempt = 0; attempt < 6 && !ok; attempt++) {
      await sleep(430 + Math.floor(Math.random() * 140));
      const r = await fetch(`${BASE}/api/statehouse/search`, { method: "POST", headers, body });
      html = await r.text();
      ok = r.status === 200 && /page <b>\d+<\/b>/.test(html);
      if (!ok) await sleep(1500 * (attempt + 1)); // backed off (429/503)
    }
    if (!ok) { console.log(`[statehouse] pagination stalled after ${entities.length} (rate-limited)`); break; }
  }
  console.log(`[statehouse] enumerated ${entities.length} entities across postback pages (last page ${lastPage})`);

  // Per entity: detail HTML (agent + address) + OCR the agent-email image.
  let scrapeToken: string | null = null;
  let done = 0;
  for (const e of entities) {
    if (done >= LIMIT) break;
    const detail = await (await fetch(`${BASE}/statehouse/${e.businessId}`, { headers: { ...BROWSER_HEADERS, cookie: cookieHeader(jar) } })).text();
    e.registeredAgent = unescapeHtml(detail.match(/Registered Agent<\/dt><dd[^>]*>([^<]+)<\/dd>/)?.[1]?.trim() ?? "");
    e.principalAddress = unescapeHtml(detail.match(/Principal Office Address<\/dt><dd[^>]*>([^<]+)<\/dd>/)?.[1]?.trim() ?? "");
    if (!scrapeToken) scrapeToken = detail.match(/[a-f0-9]{16}/)?.[0] ?? null;
    // The agent email is a runtime SVG (glyph paths) — rasterize, then OCR.
    const svg = Buffer.from(await (await fetch(`${BASE}/api/statehouse/agent/${e.businessId}`)).arrayBuffer());
    const { data } = await worker.recognize(await rasterize(svg));
    e.agentEmail = (data.text.match(/[\w.+-]+@[\w.-]+\.\w+/)?.[0] ?? "").toLowerCase();
    done++;
    if (done % 30 === 0) console.log(`[statehouse] detail+OCR ${done}/${entities.length}`);
  }
  await worker.terminate();
  console.log(`[statehouse] scrapeToken: ${scrapeToken}`);

  const result = await (await fetch(`${BASE}/api/submit/statehouse`, {
    method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify({ scrapeToken, data: { entities } }),
  })).json();
  console.log("[statehouse] === RESULT ===");
  console.log(JSON.stringify(result, null, 2));
  writeFileSync("/tmp/statehouse-result.json", JSON.stringify(result, null, 2));
}

main().catch((e) => { console.error(e); process.exit(1); });
