/**
 * Reference solver for Site 1 (OmniCorp Job Portal). Proves the challenge is
 * beatable end-to-end and exercises the scoring engine. NOT given to
 * participants — it's our verification harness + a worked example.
 *
 *   npm run solve:megacorp
 *
 * Env:
 *   BASE_URL        default http://localhost:3000
 *   SOLVER_LIMIT    OCR only the first N jobs (default: all). Lower = faster.
 *   SOLVER_COUNTRY  x-debug-country sent for the geo-restricted region (default US)
 *                   — stands in for "route through a US proxy/VPN".
 *
 * Demonstrates: session/cookie prefetch, hidden JSON API, pagination across
 * regions, geo bypass (proxy header), OCR of salary images, polite pacing, and
 * the per-team scrapeToken from a detail page.
 */
import { createWorker, type Worker } from "tesseract.js";
import { REGIONS, type PublicListing } from "../../lib/megacorp";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const LIMIT = process.env.SOLVER_LIMIT ? Number(process.env.SOLVER_LIMIT) : Infinity;
const COUNTRY = process.env.SOLVER_COUNTRY ?? "US";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
// Humanized jitter -> good stealth grade, never trips the breaker.
const polite = () => sleep(120 + Math.random() * 280);

let cookieHeader = "";

async function api(path: string, init: RequestInit = {}): Promise<Response> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      ...(init.headers ?? {}),
      ...(cookieHeader ? { cookie: cookieHeader } : {}),
      "x-debug-country": COUNTRY, // simulate proxy/VPN egress country
    },
  });
  return res;
}

function captureCookies(res: Response) {
  const set = res.headers.getSetCookie?.() ?? [];
  const jar = new Map(cookieHeader ? cookieHeader.split("; ").map((c) => c.split("=").slice(0, 2) as [string, string]).map(([k, v]) => [k, v]) : []);
  for (const c of set) {
    const [pair] = c.split(";");
    const idx = pair.indexOf("=");
    jar.set(pair.slice(0, idx), pair.slice(idx + 1));
  }
  cookieHeader = [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
}

function parseSalaryImage(text: string): { salaryMin?: number; salaryMax?: number; recruiterEmail?: string } {
  const out: { salaryMin?: number; salaryMax?: number; recruiterEmail?: string } = {};
  const sal = text.match(/\$?\s*([\d,]{4,})\s*[-–—]\s*\$?\s*([\d,]{4,})/);
  if (sal) {
    out.salaryMin = Number(sal[1].replace(/,/g, ""));
    out.salaryMax = Number(sal[2].replace(/,/g, ""));
  }
  const email = text.match(/[\w.\-]+@omnicorp\.example/i);
  if (email) out.recruiterEmail = email[0].toLowerCase();
  return out;
}

async function main() {
  console.log(`[solver] target ${BASE} · OCR limit ${LIMIT} · egress ${COUNTRY}`);

  // 1. Register.
  const reg = await (await fetch(`${BASE}/api/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ teamName: `RefSolver-${Date.now() % 100000}` }),
  })).json();
  const token: string = reg.token;
  console.log(`[solver] registered team ${reg.teamName}`);

  // 2. Login wall: register a candidate account -> verify emailed code -> sign in.
  //    (Use any burner inbox for the code; here we read the self-hosted inbox.)
  const acctEmail = `solver-${Date.now() % 100000}@burner.mail`;
  const acctPass = "solverpass1";
  await fetch(`${BASE}/api/megacorp/account/register`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: acctEmail, password: acctPass }),
  });
  const inbox = await (await fetch(`${BASE}/api/mail/inbox?address=${encodeURIComponent(acctEmail)}`)).json();
  const code = inbox.messages?.[0]?.text?.match(/\b(\d{6})\b/)?.[1];
  await fetch(`${BASE}/api/megacorp/account/verify`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: acctEmail, code }),
  });
  const sess = await fetch(`${BASE}/api/megacorp/account/login`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: acctEmail, password: acctPass, token }),
  });
  captureCookies(sess); // og_session (auth) + og_team
  console.log(`[solver] signed in to OmniCorp as ${acctEmail}`);

  const authed: RequestInit = { headers: { authorization: `Bearer ${token}` } };

  // 3. Paginate the hidden API across every region.
  const listings: PublicListing[] = [];
  for (const region of REGIONS) {
    let page = 1;
    let totalPages = 1;
    do {
      const res = await api(`/api/megacorp/listings?region=${region.id}&page=${page}`, authed);
      if (res.status === 451) {
        console.log(`[solver] ${region.id} geo-blocked — would need a proxy here`);
        break;
      }
      const data = await res.json();
      listings.push(...data.items);
      totalPages = data.totalPages;
      page++;
      await polite();
    } while (page <= totalPages);
    console.log(`[solver] ${region.id}: collected (running total ${listings.length})`);
  }

  // 4. Grab our per-team scrapeToken from a detail page (HTML).
  const detailHtml = await (await api(`/megacorp/careers/${listings[0].uuid}`)).text();
  const nonce = detailHtml.match(/[a-f0-9]{16}/)?.[0];
  console.log(`[solver] scrapeToken from detail page: ${nonce}`);

  // 5. OCR the salary/email images (the OCR-only fields).
  const worker: Worker = await createWorker("eng");
  const jobs: Record<string, unknown>[] = [];
  let ocrCount = 0;
  for (const l of listings) {
    const job: Record<string, unknown> = { ...l };
    if (ocrCount < LIMIT) {
      const buf = Buffer.from(
        await (await fetch(`${BASE}/challenges/megacorp/salary/${l.uuid}.png`)).arrayBuffer()
      );
      const { data } = await worker.recognize(buf);
      Object.assign(job, parseSalaryImage(data.text));
      ocrCount++;
      if (ocrCount % 50 === 0) console.log(`[solver] OCR ${ocrCount}/${Math.min(LIMIT, listings.length)}`);
    }
    jobs.push(job);
  }
  await worker.terminate();
  console.log(`[solver] OCR'd ${ocrCount} salary images`);

  // 6. Submit.
  const submitRes = await fetch(`${BASE}/api/submit/megacorp`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify({ scrapeToken: nonce, data: { jobs } }),
  });
  const result = await submitRes.json();
  console.log("[solver] === RESULT ===");
  console.log(JSON.stringify(result, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
