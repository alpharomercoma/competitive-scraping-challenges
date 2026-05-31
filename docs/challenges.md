# Challenge Documentation (Organizer Reference)

> **Internal / organizer-facing.** This file documents every challenge site, its
> endpoints, defenses, the intended bypass technique, and how scoring works. Do
> **not** hand this to participants — completeness scoring depends on the
> ground-truth data staying hidden. Participants only get the public briefs on
> `/rules`.

The platform hosts a shared scoring engine + leaderboard and a series of themed
**target sites** of increasing difficulty. Each defense is intentionally
*defeatable* by exactly one technique from the talk — the goal is to force the
technique, not to be unbreakable.

## Difficulty progression (the "threat ladder")

Difficulty is **cumulative** — each site layers new techniques on the last.
Six targets, surfaced on the hub as a visual "threat ladder". **Every obstacle is
a real-world scraping problem — no trivia, no CTF puzzles.**

| # | Target | Tier | Real obstacles |
|---|--------|------|----------------|
| 01 | OmniCorp Job Portal `/megacorp` | **ENTRY** | signup CAPTCHA (svg, OCR) · register+verify-email+signin login wall · headless nudge · OCR salary/email · hidden JSON API · geo-locked region · rate-limit + backoff |
| 02 | Abyssal Salvage `/salvage` | **LOW** | slow/throttled origin (backoff) · muddy sonar-log OCR (coords) · hover-to-load XHR-only manifests · pagination → concurrency |
| 03 | The Syndicate `/syndicate` | **ELEVATED** | behavioral mouse-movement gate · scanned-PDF OCR (image-only) · audio CAPTCHA (Whisper/STT) |
| 04 | Eye in the Sky `/casino` | **HIGH** | partner-hotel cookie trust chain · en-US/America-Los_Angeles fingerprint · behavioral floor gate · watermarked OCR · US-only geo · live-odds scaling |
| 05 | Specimen Registry `/specimen` | **SEVERE** | visible reCAPTCHA v2 (every Nth profile) · header fingerprint gate · messy medical-chart OCR · deeply nested hidden API · per-IP rotation gate |
| 06 | //NULLBAZAAR `/blackmarket` | **CRITICAL** | burner-email registration · geo-block (proxy out) · audio CAPTCHA · curl_cffi background-JSON · per-record arithmetic captcha · table→detail-popup→multi-PDF documents (OCR) · per-IP rotation gate — nearly every technique at once |

Site 1 is a gentle on-ramp; Site 6 stacks nearly everything. All are solvable
with the talk's toolset within the session.

> **Not CTF:** an earlier draft gated some sites behind "search this trivia fact"
> answers — that was removed. Search tooling (SearXNG/ddgs) is for *finding* the
> targets/endpoints, never a puzzle to unlock data.

---

## Cross-cutting: the "fragile origin" load defense

**Requirement:** aggressive multi-worker scraping past a threshold should "down
the server," testing whether participants scale *responsibly* (backoff,
distributed identities) rather than hammering a single target.

### Decision: scoped per-participant, NOT global

The breaker is keyed by **both the team token and the client IP** — never a
single shared global counter. Rationale:

1. **Fairness / gameability.** A global takedown lets one aggressive team deny
   service to everyone. That is unfair and turns the competition into sabotage.
2. **Realism.** Real anti-bot systems (Akamai, Cloudflare, DataDome) do not take
   *themselves* down — they tarpit / ban the *offending client*. Per-client
   scoping is the realistic behavior.
3. **Platform reality.** Vercel serverless autoscales; you cannot actually take
   the origin down globally on the free tier even if you wanted to.
4. **It teaches the right lesson.** Keying on **IP** (not just the token) means
   piling many workers behind one IP trips the breaker. The intended winning
   strategy is exactly the talk's content: **distribute workers across
   proxies/VMs and add humanized backoff** so no single identity/IP exceeds the
   threshold.

A cosmetic **"origin health"** indicator may be shown for narrative flavor, but
it is purely visual and never blocks other teams.

---

## Cross-cutting: the rotation gate (Specimen + ASIC — forces proxy rotation)

A steady-state **per-(team, IP) request budget** (`lib/server/rotation.ts`, default
~15 hits) on the Specimen + ASIC data endpoints. Spend the budget from one egress
IP and that `(team, IP)` pair is parked on a short cooldown (~90s) → to keep
scraping at speed you must present a **fresh proxy IP** (residential/datacenter/
free-list rotation — a core talk technique).

**Why keyed on (team, IP), not IP alone — the fairness decision:**
- Free-list proxies (free-proxy-list.net etc.) are globally shared + die often; a
  pure per-IP ban would collide across unrelated users and brick teams when a
  proxy drops.
- Participants behind one venue NAT would otherwise collectively punish each other.
- Keying on `(token, IP)` forces *each team* to rotate without that collateral
  damage; the **cooldown (not a permanent ban)** means a proxy-less team can still
  finish slowly. **Rotation is a speed advantage, not a hard wall** → fair.

Production-only (auto-enabled when `UPSTASH_*` is set; `ROTATION_FORCE=1` locally,
`ROTATION_DISABLED=1` off). Tunables: `ROTATION_THRESHOLD`, `ROTATION_COOLDOWN`.
Distinct from the burst circuit breaker below (which catches hammering, not steady
scraping).

## Cross-cutting: geo-gating (forces a proxy/VPN)

Some target regions are restricted to certain countries. A request from a
disallowed country gets **`451 Unavailable For Legal Reasons`**, forcing the
participant to route through a proxy/VPN (even a free one) in an allowed country
— the "manage digital identities" lesson.

- Configured by `GEO_ALLOWED_COUNTRIES` (default `US`) and
  `MEGACORP_RESTRICTED_REGION` (default `na-east`). **Set the allow-list to a
  country your participants are NOT in** so everyone must proxy.
- Client country comes from `x-vercel-ip-country` (set server-side by Vercel,
  not spoofable by the client). Locally, `GEO_SIMULATE_COUNTRY` or — with
  `ALLOW_GEO_DEBUG=1` — an `x-debug-country` header (never enable in prod).
- The geo-restricted region's records are **excluded from the "all regions"
  view**, so they're only reachable by explicitly requesting that region from an
  allowed country. Completeness therefore **cannot be maxed without proxying
  in** (in the default config, ~123 of 600 records, ~20%, live behind the gate).
- Unknown country (e.g. local dev with no geo configured) is treated as allowed,
  so the app is usable out-of-the-box.

### Mechanism (`lib/ratelimit.ts` → `guard(scope, [tokenId, ip])`)

Three layers, strictest outcome wins. All counters live in Redis and expire, so
nothing accumulates against the free-tier budget.

| Layer | Window | Threshold | Effect when exceeded |
|---|---|---|---|
| Steady-state limit | 10 s | 25 req / key | `429` + `Retry-After: 10` |
| Burst breaker | 3 s | 40 req / key | **Trips**: `503` for a cooldown |
| Trip cooldown | — | escalating | `15s × trips`, capped at `120s` |

- While tripped, **all** requests for that key get `503` with `Retry-After`.
- Each trip increments `trips:<scope>:<id>` (1 h TTL) → the cooldown grows each
  time, so the only recovery is to **actually back off**.
- Trip count feeds the **stealth grade** (see Scoring) — sloppy scrapers rank
  lower even if their data is complete.

> Tunables are exported as `limits` and can be relaxed/tightened per event size.

---

## Platform endpoints (shared)

Base URL = deployment origin.

### Platform registration (simple — no email gate here)
- `POST /api/register` `{ teamName }` → `{ teamId, token (JWT) }`. Per-IP rate-limited.
- The `token` is the credential for every target (`Authorization: Bearer <token>`)
  and for submissions. Browser scrapers can also `POST /api/team/activate` to set a
  shared `gn_team` cookie.
- The **register → verify-email → sign-in** flow is a *challenge obstacle inside
  Site 01* (the OmniCorp login wall), not platform friction — see Site 1 below.

### Cross-cutting: origin latency (realistic slow servers)
`lib/server/latency.ts` adds a modest, jittered server-side delay to data
endpoints — heaviest on Salvage (the "low-bandwidth oceanic" archive ~0.5–1.5s)
and ASIC, lighter elsewhere. It rewards concurrency + backoff over a hammering
single worker and is capped (≤2.8s) to respect Vercel `maxDuration`. Tunable via
`LATENCY_SCALE` (0 disables, for CI). Salvage layers on a **per-record drip** (NDJSON
stream); ASIC's Detail popup also shows a **full-screen decrypt loader** so the cost
of slow origins is visceral on recurring scrapes (negligible for a one-off).

### Cross-cutting: payload & markup obfuscation (scoped, limited)
Not blanket — applied to a few challenges only, on-the-fly (no committed blobs):
- **base64** — Specimen dossier (`{ encoding:"base64", data }`).
- **XOR + base64** — ASIC settlement (`{ alg:"xor-b64", enc }`, key = lot uuid; the
  browser reverses it in JS). Helpers: `lib/server/obfuscate.ts`.
- **HTML honeypots** — Specimen index + ASIC lots table: CSS-hidden decoy rows
  (`.idx-decoy`, fake uuids dropped by the scorer) and hidden junk text (`.tok-x`).
- **Proof-of-work** — Casino cage clearance (ALTCHA Argon2id, memory-hard, `lib/server/altcha.ts`).

All are reversible with the talk's techniques (decode / strip nodes / brute-force /
read the JSON API); none is real protection — the point is to teach reading through it.

### Site 07 — Statehouse Business Registry (apex)
A US Secretary-of-State business-entity search, modeled on real portals (Indiana
INBiz, Mississippi SOS). Gates, in order: **US-only WAF** (`checkSiteGeoFromHeaders`)
→ **arithmetic OCR CAPTCHA** (`/api/statehouse/captcha`, varied + − × ÷, whole-number
÷; OCR the operands+operator and compute) → **ASP.NET `__VIEWSTATE`/`__doPostBack`
pagination** (no `?page=` — scrape the signed `__VIEWSTATE`/`__EVENTVALIDATION` hidden
fields and re-POST with `__EVENTARGUMENT=Page$Next`; `lib/server/viewstate.ts`) →
**registered-agent email** rendered as a runtime SVG (OCR-only) → a **honeypot** form
field. Submit `entities[]` to `/api/submit/statehouse`. Reference solver:
`scripts/solver-example/registry.ts`.

**Specimen update:** the toothless test-key reCAPTCHA is gone; the deep dossier API
is now sealed behind a **multi-round CLIP/SigLIP image-grid "vision scan"**
(`/api/specimen/vision`, `lib/server/vision-round.ts`) — select the matching tiles,
they fade and reload, until a terminal no-match round. Tiles are committed CC0 photos
(`data/vision-tiles.json`), validated at gen-time for CLIP separability.

### Scaling — the single-worker → multi-VM ramp
Dataset sizes ramp geometrically (`lib/server/scale.ts`, override `<SCOPE>_COUNT`):
megacorp 1k · salvage 2k · syndicate 5k · casino 10k · specimen 25k · asic 50k ·
**statehouse 100k**. Five sites (syndicate members, casino, specimen, asic, statehouse)
generate records **and** OCR images **on the fly**:
- **Deterministic-by-index records** (`lib/server/synth.ts`): `record(i)` is a pure
  function of a seed, so the dataset is any size N with nothing committed and a
  reversible id↔index mapping (`idFromIndex`/`indexFromId`) for detail lookups.
  The answer key exposes `record(i)`, `getPage`, `get<Id>`, and `all*()` (for scoring).
- **Runtime SVG OCR images** (`lib/server/svg-image.ts`, opentype.js): each OCR field
  (salary/email/sonar/chart/receipt/slip/dossier) is served from a route that draws the
  text as glyph *outline paths* (no literal text in the markup), so an unlimited number
  of records each get a unique "scanned" image with zero committed files — still OCR-only
  (rasterize → OCR; the reference solvers rasterize the SVG with `@napi-rs/canvas`).
  Serverless-safe (pure JS; font in `public/fonts/`).

Still committed (small, fixed, or non-per-record): megacorp salary/email PNGs + salvage
sonar PNGs (the two `COUNT`-parameterized build-time sites), the megacorp signup-captcha
and statehouse math-captcha pools, the specimen CLIP vision tiles, and the syndicate
audio-CAPTCHA WAVs (a per-team STT gate, not per-record data).

### `POST /api/submit/[challenge]`
Submit scraped data for scoring. `[challenge]` = `megacorp` (Site 1), etc.
- **Auth:** `Authorization: Bearer <token>`
- **Body:** `{ "scrapeToken": string, "data": <challenge-specific> }`
- **Returns:** `{ score, completeness, accuracy, speedSeconds, stealthGrade, breakdown }`
- **`maxDuration = 60`** (Vercel) to allow scoring large payloads.
- **Anti-cheat:** `scrapeToken` is a per-team nonce embedded in that team's view
  of the target. A submission without the correct nonce is rejected — you cannot
  win by sharing answers; you must have scraped as your own team.

### `GET /api/leaderboard`
- **Returns:** top N `{ rank, teamName, score, completeness, speedSeconds, stealthGrade }`.
- Backed by a Redis **sorted set**; composite score = completeness (primary)
  with a speed tiebreak encoded into the float.

---

## Scoring model (v1)

`final = completeness (primary)` with **speed** as tiebreak/bonus and **stealth**
as a light modifier (always displayed).

- **Completeness / accuracy** (`lib/server/scoring.ts`): per-record, per-field
  comparison against the hidden canonical dataset. Exact match for IDs/enums;
  **normalized fuzzy match** (Levenshtein, similarity = `1 − dist/maxLen`, ~0.85
  threshold) for OCR'd text so imperfect OCR still earns partial credit.
- **Empty / sparse fields:** when the ground truth for a field is empty (sparse
  records — unknown coords, redacted vitals, missing protocol/cargo), an empty or
  absent submission scores **1** for that field and a fabricated value scores **0**.
  Don't hallucinate to fill a blank.
- **Speed:** `submitTime − firstSeen`, where `firstSeen:<token>` is recorded the
  first time the team authenticates against the target.
- **Stealth grade:** derived from per-token request-timing variance + breaker
  trips (`lib/server/stealth.ts`). Perfectly periodic / hammering traffic grades
  poorly. Light weight in v1.

---

## Site 1 — "OmniCorp" Dystopian Job Portal `(/megacorp)` — EASY

A hyper-corporate megacorp job board. Unlisted lucrative postings across regions.

**Narrative hook:** scrape the unlisted high-comp listings before OmniCorp pulls
them offline.

### Pages
| Path | Purpose | Defense |
|---|---|---|
| `/megacorp` | Candidate-account login wall | register → verify email → sign in |
| `/megacorp/careers` | Paginated listings + region filter | **403** without the authenticated `og_session` cookie |
| `/megacorp/careers/[uuid]` | Job detail | Salary band + recruiter email rendered **only** as an OCR image; embeds the per-team `scrapeToken` |

### APIs
| Path | Purpose | Defense |
|---|---|---|
| `POST /api/megacorp/account/register` | `{ email, password }` → emails a 6-digit code | use any burner inbox |
| `POST /api/megacorp/account/verify` | `{ email, code }` → activates the account | — |
| `POST /api/megacorp/account/login` | `{ email, password, token? }` → sets authenticated `og_session` (+ `og_team`) | — |
| `GET /api/megacorp/listings?region=&page=` | The "hidden" JSON API (the fast path) | auth-cookie-gated + `Bearer` token; per-(token,IP) `guard`; records `firstSeen` + timing |

### Defenses → intended technique
1. **Register + email-verify + sign-in login wall** — create a candidate account,
   confirm the emailed code (read it in any online **burner inbox** — the talk's
   "burner email to bypass registration"), then sign in to get the authenticated
   `og_session` cookie the careers portal requires. → account/session management.
   Email is sent for real via SMTP when `SMTP_*` is set; otherwise it lands in the
   self-hosted inbox (`GET /api/mail/inbox?address=`) so local/demo works free.
2. **Soft headless/fingerprint nudge** — client-side check for
   `navigator.webdriver`, `HeadlessChrome` UA, zero plugins → cosmetic friction
   banner (not a hard block). → light Playwright/Patchright stealth.
3. **Volume + pagination + the fragile-origin breaker** — ~600 listings across 6
   regions, paginated; the per-(token,IP) breaker above. → concurrency, but
   *distributed* (proxies/multi-VM) + backoff. This is the scaling test.
4. **OCR-only fields** — `salaryMin`, `salaryMax`, `recruiterEmail` exist only
   inside `/challenges/megacorp/salary/<uuid>.png`, absent from HTML and JSON. →
   OCR (Tesseract / RapidOCR).
5. **Hidden JSON API** — `/api/megacorp/listings` returns the structured data,
   rewarding network-tab discovery / direct requests. → `curl_cffi` fast path.
6. **Geo-restricted region** — the `na-east` region returns `451` unless the
   request originates from an allowed country, and is hidden from the all-regions
   view. → proxy/VPN rotation (see cross-cutting geo-gating above).

### Data shape (per listing — ground truth)
```jsonc
{
  "uuid": "…",            // exact match
  "title": "…",           // exact-ish (fuzzy)
  "department": "…",       // enum, exact
  "region": "…",          // enum, exact
  "postedAt": "ISO date", // exact
  "salaryMin": 0,          // OCR image only — fuzzy/number
  "salaryMax": 0,          // OCR image only — fuzzy/number
  "recruiterEmail": "…"   // OCR image only — fuzzy
}
```

### Expected submission
```jsonc
{
  "scrapeToken": "<per-team nonce from your job-detail pages>",
  "data": { "jobs": [ { /* the listing shape above */ } ] }
}
```

### Intended winning path
Register → get cookie → discover `/api/megacorp/listings` → paginate all
regions concurrently **but throttled / distributed** (so the breaker never
trips) → OCR each salary image → submit with the per-team nonce.

---

## Site 2 — "The Syndicate" `(/syndicate)` — MEDIUM *(built)*

Espionage registry of an underground syndicate (96 operators across 4 factions).
Identity: typewriter/noir dossier. Adds, on top of Site 1's stack:

### Pages
| Path | Purpose | Defense |
|---|---|---|
| `/syndicate` | Behavioral clearance gate | Records mousemove; must look human |
| `/syndicate/registry` | Outer operators list | **403** without `syn_clearance` cookie |
| `/syndicate/registry/[uuid]` | Operator file | links the scanned dossier PDF (OCR); per-team `scrapeToken` |
| `/syndicate/inner-circle` | Audio-locked bosses | audio CAPTCHA unlock UI |

### APIs
| Path | Purpose |
|---|---|
| `POST /api/syndicate/clearance` | mouse samples → verify → `syn_clearance` (+`syn_team`) cookie |
| `GET /api/syndicate/registry?faction=&page=` | outer roster JSON (clearance-gated) |
| `GET /api/syndicate/audio` | reveal this team's assigned intercept WAV |
| `POST /api/syndicate/audio` | `{transcript}` → per-NATO-word match (≥75%) → `syn_audio` cookie |
| `GET /api/syndicate/inner-circle` | bosses JSON (needs clearance **+** solved audio) |

### Defenses → technique
1. **Behavioral mouse-movement gate** (`lib/server/mousegate.ts`) — rejects
   instant / perfectly-straight / perfectly-periodic motion; accepts curved,
   variable-cadence wander. → humanized "mouse wander" (stealth automation).
2. **Dossier OCR** — each operator's `realName` + `bounty` live only in a
   committed **image-only PDF** (`/challenges/syndicate/dossier/<uuid>.pdf`).
   PyMuPDF text extraction fails; rasterize (pdftoppm) + Tesseract. → OCR.
3. **Audio CAPTCHA** — the inner circle (Underboss/Boss) is voice-locked. Each
   team is assigned one of 12 pre-generated **intercept WAVs** (espeak-ng + ffmpeg
   noise, committed). Transcribe the NATO phonetics with Whisper/Google STT and
   POST it to unlock. → audio STT.

Scored fields: codename, rank, faction, territory, status, joinedAt (public),
realName + bounty (OCR). Inner-circle operators are in the answer key, so 100%
**requires** solving the audio gate.

## Site 3 — "Anomalous Specimen" `(/specimen)` — HARD *(built)*

Classified clinical registry (120 specimens). Identity: containment-vault
(hazard + clinical). The boss level:

### Pages / APIs
| Path | Purpose | Defense |
|---|---|---|
| `/specimen` | Public index + token activation | summary fields only · **HTML honeypots** (decoy rows + split-text) |
| `/specimen/[uuid]` | Specimen file | chart image (OCR); every 10th shows a verification notice; `scrapeToken` |
| `GET /api/specimen/registry?page=` | index JSON | **fingerprint-gated** |
| `GET /api/specimen/dossier/[uuid]` | deeply-nested containment dossier | **fingerprint-gated** (+ optional reCAPTCHA) — the ONLY full-data source |
| `POST /api/specimen/enter` | set `spec_team` cookie from token | — |

### Defenses → technique
1. **Visible reCAPTCHA v2 wall** (`RecaptchaWall`) on **every Nth profile**
   (`RECAPTCHA_EVERY`, default 5) — a real Google widget. Defaults to Google's
   public **test keys** so it renders with zero setup; set real
   `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` + `RECAPTCHA_SECRET_KEY` (free) for a real
   challenge (audio fallback → Whisper). It gates the human UI; scrapers bypass it
   by hitting the fingerprint-gated dossier API directly (the lesson).
2. **Fingerprint / automation gating** (`lib/server/fingerprint.ts`) — header
   inspection blocks `python-requests`/`curl`/headless UAs and clients with no
   `Accept-Language`; passes a credible browser fingerprint. → **curl_cffi
   impersonation** / stealthed browser + identity rotation.
3. **Messy medical-chart OCR** — `coreTemp` + `fieldStrength` exist only in a
   noisy scanned chart (`/challenges/specimen/charts/<uuid>.png`). → OCR.
4. **Deeply-nested hidden API** — `dossier.containment.{cellType,protocol}` (and
   intake/incidents) are **never rendered in the UI**; only the nested JSON at
   `/api/specimen/dossier/<uuid>` has them, and that payload is **base64-obfuscated**
   (`{ encoding:"base64", data }`). → `curl_cffi` + API interception + decode.
   Scoring uses dot-path fields (`dossier.containment.cellType`), so the deep
   data is required for full marks.
5. **HTML honeypots on the index** (`/specimen`) — CSS-hidden decoy rows (fake
   uuids, class `.idx-decoy`) and a hidden junk fragment wedged mid-`designation`
   (`.tok-x`) so a raw-HTML/`textContent` scrape mis-captures. → use the JSON API,
   read `inner_text`, or strip the hidden nodes.
6. **Sparse records** — ~12% of charts have a redacted vital (`coreTemp`/`fieldStrength`
   = `null`, chart shows "——") and ~10% of dossiers have no `protocol` on file (`""`).
   Ground truth is empty for those; the scorer rewards an honest blank and zeroes an
   invented value.

> **Verification:** `scripts/solver-example/{syndicate,specimen}.ts` are runnable
> reference solvers. Asset solvability is proven by `scripts/proof-assets.mjs`
> (Tesseract reads the chart + dossier) and `scripts/proof-audio.mjs` (Whisper
> transcribes the intercepts). Validator/gate logic is covered by `npm test`.

---

## Site 4 — "Abyssal Salvage" `(/salvage)` — LOW *(built, ~84 wrecks)*

Deep-sea shipwreck registry on a deliberately **slow, throttled origin**.
- **APIs:** `GET /api/salvage/registry?page=` (**simulated-streamed NDJSON** — see below),
  `GET /api/salvage/manifest/<uuid>` (the hover-loaded nested cargo manifest).
- **Real obstacles → technique:**
  1. Low-bandwidth origin + per-(token,IP) breaker → exponential backoff, staggered pacing, concurrency.
  2. **Drip-streamed registry:** the list endpoint returns `application/x-ndjson` and
     dribbles one wreck per line with a jittered per-record delay (first line is meta
     `{stream,page,totalPages,total}`). Don't `.json()` it — stream with
     `requests(..., stream=True)` / `iter_lines()` and read to completion.
  3. `latitude`/`longitude` only in a muddy, low-contrast **sonar-log PNG** → OCR (RapidOCR/Tesseract).
  4. Cargo manifest (`primaryCargo`, `tonnage`) loads only on **hover** (a hidden AJAX endpoint) → call it directly / emulate hover.
  5. **Sparse records (~12–17%):** some wrecks have unknown coordinates (sonar log
     reads "———", `latitude`/`longitude` = `null`) or no surviving cargo manifest
     (`primaryCargo` = `""`). Ground truth is empty — emit empty, don't invent.
- Submit `{ scrapeToken, data: { wrecks: [...] } }`.

## Site 5 — "Eye in the Sky" `(/casino)` — HIGH *(built, ~150 entries)*

Vegas high-roller VIP ledger behind a **session trust chain**.
- **APIs:** `POST /api/casino/partner/<hotel>` (×3, prefetch comp cookies),
  `POST /api/casino/floor` (behavioral gate), `GET|POST /api/casino/pow`
  (proof-of-work), `GET /api/casino/ledger?page=`.
- **Real obstacles → technique:**
  1. **Trust building:** must hold comp cookies from all 3 partner hotels + a
     credible US-tourist fingerprint — `Accept-Language: en-US` **and** a
     `tz=America/Los_Angeles` cookie (set from `Intl`, or spoofed) → cookie
     prefetch + granular fingerprint spoofing (Playwright `locale`/`timezoneId`).
  2. **Floor surveillance:** the ledger only unlocks after humanized mouse wander
     + scrolling + idle dwell (`POST /api/casino/floor`) → behavioral emulation.
  3. **Proof-of-work cage clearance:** `GET /api/casino/pow` mints a signed ALTCHA
     **Argon2id** hashcash challenge (memory-hard, ~19 MB/attempt); brute-force the
     counter (a few dozen attempts, ~2 s) and `POST` it back for a `pow_ok` cookie
     before the ledger opens (`lib/server/altcha.ts` + `lib/altcha-argon2.ts`,
     `altcha-lib` + `hash-wasm`). Solve once, reuse the cookie — re-solving per request is the trap.
  4. `playerId` + `payoutUsd` only on **watermarked surveillance snapshots** → OCR through the watermark.
  5. **US-only geo** (gaming licence) → proxy. Live odds + 150 entries → concurrency.
- Submit `{ scrapeToken, data: { bets: [...] } }`.

## Site 6 — "//NULLBAZAAR" `(/blackmarket)` — CRITICAL *(built, ~60 lots)*

Dark-web compute auction — the boss level, our real **business-registry pattern**:
a table of a few columns → a **Detail** button → an AJAX popup (loaded after a
delay) with the deep settlement → a **Documents** toggle listing several named
PDFs whose contents vary.
- **APIs:** `GET|POST /api/asic/captcha` (audio CAPTCHA), `GET /api/asic/lots?page=`
  (obfuscated table — masked bids), `GET /api/asic/lot/<uuid>?a=<answer>` (the
  Detail popup payload: settlement + the document list).
- **Real obstacles → technique:**
  1. **Burner-email registration** (Site 01 login wall) + platform token to enter.
  2. **Geo-block** (US/EU/cooperating jurisdictions) → proxy out to a permitted region.
  3. **Audio CAPTCHA wall** (reuses the intercept-audio system) → Whisper/Google STT.
  4. **Per-record arithmetic challenge:** each lot's Detail is gated by a distorted
     `"x + y = ?"` image (different per lot, self-hosted, no API key) → OCR it, add,
     pass `?a=<answer>`. Wrong/absent → `403`.
  5. Real `buyerId` + `clearingPriceUsd` are **not in the table** — only in the
     fingerprint-gated Detail **background JSON**, and that payload is **obfuscated**:
     `{ alg:"xor-b64", enc }` = base64(byte-wise XOR(utf8(json), lot uuid)). Reverse it
     (the browser does the same in JS) → `curl_cffi` + API interception + deobfuscation.
  6. **HTML honeypots:** the lots table salts the DOM with CSS-hidden decoy rows
     (fake uuids, class `.idx-decoy`) and wedges hidden junk into the hardware text
     (`.tok-x`). A naive `tbody tr`/`textContent` scrape ingests garbage → prefer the
     JSON API, read `inner_text`, or strip the hidden nodes. Decoy uuids match nothing,
     so the scorer drops them.
  7. **Documents toggle → 3 named PDFs** (`settlement-receipt.pdf`,
     `chain-of-custody.pdf`, `spec-sheet.pdf`), each image-only with *different*
     fields (hammer/serial · custodian/origin · TFLOPS/kW) → OCR all three.
  8. Slow popup (origin latency + full-screen decrypt loader) + per-(token,IP) rotation gate + breaker.
- Submit `{ scrapeToken, data: { lots: [...] } }` — one whole JSON; fields span the
  table, the Detail JSON, and all three PDFs.

## Free-tier guardrails

- All API routes that do real work set `maxDuration = 60`.
- Every Redis counter has a TTL; request-timing logs are `LTRIM`-capped.
- All OCR/PDF/audio assets are **pre-generated and committed** — never generated
  at runtime (node-canvas/sharp/Whisper don't run reliably on Vercel serverless).
- No external paid services. reCAPTCHA v2 (Site 3) is free.
