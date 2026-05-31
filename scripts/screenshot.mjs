// Visual verification via system chromium (no chrome needed).
// Self-contained: spawns `next start`, waits, screenshots, kills it.
//   node scripts/screenshot.mjs
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";

const notes = [];
async function safe(label, fn) {
  try {
    return await fn();
  } catch (e) {
    notes.push(`${label}: ${e?.message ?? e}`);
    return null;
  }
}

const PORT = 3100;
const BASE = `http://localhost:${PORT}`;
const OUT = "/tmp/shots";
mkdirSync(OUT, { recursive: true });

const server = spawn("npm", ["run", "start", "--", "-p", String(PORT)], {
  cwd: process.cwd(),
  stdio: "ignore",
  env: { ...process.env, ALLOW_GEO_DEBUG: "1", CAPTCHA_DISABLED: "1" },
  detached: false,
});

async function waitReady(timeoutMs = 40000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(`${BASE}/api/leaderboard`);
      if (r.ok) return;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("server did not become ready");
}

await waitReady();
console.log("server ready");

const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium-browser",
  headless: true,
  args: ["--no-sandbox"],
});
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });

// Simple platform team registration.
const reg = await (await ctx.request.post(`${BASE}/api/register`, { data: { teamName: "Recon Unit 7" } })).json();
notes.push(`register: token=${Boolean(reg.token)}`);
await ctx.request.post(`${BASE}/api/team/activate`, { data: { token: reg.token } }); // shared gn_team for new sites
// OmniCorp Site-01 login wall: register account -> verify (self-hosted inbox in dev) -> sign in.
const acctEmail = "recon@burner.mail";
await ctx.request.post(`${BASE}/api/megacorp/account/register`, { data: { email: acctEmail, password: "hunter2xy" } });
const inboxJson = await (await ctx.request.get(`${BASE}/api/mail/inbox?address=${encodeURIComponent(acctEmail)}`)).json();
const code = inboxJson.messages?.[0]?.text?.match(/\b(\d{6})\b/)?.[1];
await ctx.request.post(`${BASE}/api/megacorp/account/verify`, { data: { email: acctEmail, code } });
const login = await ctx.request.post(`${BASE}/api/megacorp/account/login`, { data: { email: acctEmail, password: "hunter2xy", token: reg.token } });
notes.push(`omnicorp login: ${login.status()}`);
// Populate the leaderboard with one partial submission for the screenshot.
const listing = await (await ctx.request.get(`${BASE}/api/megacorp/listings?page=1`, {
  headers: { authorization: `Bearer ${reg.token}` },
})).json();
const detailHtml = await (await ctx.request.get(`${BASE}/megacorp/careers/${listing.items[0].uuid}`)).text();
const nonce = detailHtml.match(/[a-f0-9]{16}/)?.[0];
await ctx.request.post(`${BASE}/api/submit/megacorp`, {
  headers: { authorization: `Bearer ${reg.token}` },
  data: { scrapeToken: nonce, data: { jobs: listing.items.map((j) => ({ ...j, salaryMin: 100000, salaryMax: 200000, recruiterEmail: "x@omnicorp.example" })) } },
});

// --- Syndicate: pass the behavioral clearance gate to unlock the registry ---
function humanPath(n = 60) {
  const s = [];
  let t = 0;
  for (let i = 0; i < n; i++) {
    const x = i * 9 + Math.round(Math.sin(i / 3) * 6) + ((i * 17) % 5);
    const y = 240 + Math.round(Math.sin(i / 2.1) * 80) + ((i * 29) % 7);
    t += 14 + ((i * 41) % 45);
    s.push({ x, y, t });
  }
  return s;
}
const synClr = await safe("syn-clearance", async () =>
  (await ctx.request.post(`${BASE}/api/syndicate/clearance`, { data: { samples: humanPath(), token: reg.token } })).json()
);
notes.push(`syn-clearance cleared=${synClr?.cleared}`);
const synReg = await safe("syn-registry", async () =>
  (await ctx.request.get(`${BASE}/api/syndicate/registry?page=1`, { headers: { authorization: `Bearer ${reg.token}` } })).json()
);

// --- Specimen: set the team cookie so the detail page reveals the nonce ---
await safe("spec-enter", async () => (await ctx.request.post(`${BASE}/api/specimen/enter`, { data: { token: reg.token } })).json());
const specReg = await safe("spec-registry", async () =>
  (await ctx.request.get(`${BASE}/api/specimen/registry?page=1`, {
    headers: {
      authorization: `Bearer ${reg.token}`,
      "user-agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
      "accept-language": "en-US,en;q=0.9",
    },
  })).json()
);
notes.push(`syn items=${synReg?.items?.length} spec items=${specReg?.items?.length}`);
const synUuid = synReg?.items?.[0]?.uuid;
const specUuid = specReg?.items?.[0]?.uuid;

// uuids for the public detail-page shots (read from committed data).
const { readFileSync } = await import("node:fs");
const salvUuid = JSON.parse(readFileSync("data/salvage.json", "utf8"))[0]?.uuid;
const casinoUuid = JSON.parse(readFileSync("data/casino.json", "utf8"))[0]?.uuid;
const asicUuid = JSON.parse(readFileSync("data/asic.json", "utf8"))[0]?.uuid;
const specimens = JSON.parse(readFileSync("data/specimen.json", "utf8"));
const recaptchaUuid = specimens[4]?.uuid; // 5th profile → reCAPTCHA wall

const page = await ctx.newPage();
const shots = [
  ["/", "01-hub"],
  ["/register", "02-register"],
  ["/learn", "00-learn"],
  ["/leaderboard", "03-leaderboard"],
  ["/rules", "04-rules"],
  ["/megacorp", "05-omnicorp-landing"],
  ["/megacorp/careers?region=apac", "06-careers"],
  [`/megacorp/careers/${listing.items[0].uuid}`, "07-detail"],
  ["/syndicate", "08-syndicate-gate"],
  ["/syndicate/registry", "09-syndicate-registry"],
  ...(synUuid ? [[`/syndicate/registry/${synUuid}`, "10-syndicate-dossier"]] : []),
  ["/syndicate/inner-circle", "11-syndicate-audio"],
  ["/specimen", "12-specimen-index"],
  ...(specUuid ? [[`/specimen/${specUuid}`, "13-specimen-detail"]] : []),
  ["/salvage", "14-salvage-registry"],
  ...(salvUuid ? [[`/salvage/${salvUuid}`, "15-salvage-sonar"]] : []),
  ["/casino", "16-casino-pit"],
  ...(casinoUuid ? [[`/casino/${casinoUuid}`, "17-casino-slip"]] : []),
  ["/blackmarket", "18-nullbazaar"],
  ...(asicUuid ? [[`/blackmarket/${asicUuid}`, "19-asic-detail"]] : []),
  ...(recaptchaUuid ? [[`/specimen/${recaptchaUuid}`, "20-specimen-recaptcha"]] : []),
  ["/blackmarket/lots", "21-asic-lots-gated"],
];

const taken = [];
for (const [path, name] of shots) {
  await safe(`shot ${name}`, async () => {
    await page.goto(`${BASE}${path}`, { waitUntil: "networkidle", timeout: 15000 });
    await page.waitForTimeout(700); // let fonts + reveals settle
    await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
    taken.push(name);
  });
}

await browser.close();
server.kill("SIGKILL");
writeFileSync("/tmp/shot-status.json", JSON.stringify({ taken, notes }, null, 2));
console.log(`done -> ${OUT}`);
process.exit(0);
