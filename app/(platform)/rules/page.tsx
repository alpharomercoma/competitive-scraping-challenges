export const metadata = { title: "field guide // greynet" };

const TARGETS = [
  { id: "megacorp", n: "01", name: "OmniCorp Careers", submit: "megacorp", key: "jobs[]", obstacles: "signup CAPTCHA (OCR) · register → verify-email (burner) → signin · headless nudge · OCR salary/email · hidden JSON API · geo-locked region · rate-limit/backoff" },
  { id: "salvage", n: "02", name: "Abyssal Salvage", submit: "salvage", key: "wrecks[]", obstacles: "slow throttled origin (backoff) · muddy sonar-log OCR (coords) · hover-to-load XHR-only manifests" },
  { id: "syndicate", n: "03", name: "The Syndicate", submit: "syndicate", key: "members[]", obstacles: "behavioral mouse-gate · scanned dossier OCR · audio CAPTCHA (STT) for the inner circle" },
  { id: "casino", n: "04", name: "Eye in the Sky", submit: "casino", key: "bets[]", obstacles: "partner-hotel cookie chain · en-US + America/Los_Angeles fingerprint · behavioral floor gate · watermarked OCR · US-only geo" },
  { id: "specimen", n: "05", name: "Specimen Registry", submit: "specimen", key: "specimens[]", obstacles: "multi-round vision-grid CAPTCHA (CLIP/SigLIP) sealing the dossier API · fingerprint gate · messy-chart OCR · deeply-nested hidden API · per-IP budget → rotate proxies" },
  { id: "asic", n: "06", name: "//NULLBAZAAR", submit: "asic", key: "lots[]", obstacles: "geo-block (proxy out) · audio CAPTCHA · curl_cffi background-JSON · per-record arithmetic captcha · multi-document OCR · per-IP budget → rotate proxies · don't hammer" },
  { id: "statehouse", n: "07", name: "Statehouse Registry", submit: "statehouse", key: "entities[]", obstacles: "US-only WAF (proxy in) · arithmetic OCR captcha (+ − × ÷) · ASP.NET __VIEWSTATE/__doPostBack pagination · registered-agent email OCR · honeypot field" },
];

export default function RulesPage() {
  return (
    <div className="mx-auto max-w-3xl px-6 py-16">
      <p className="font-mono text-xs uppercase tracking-[0.3em] text-signal-dim">operator field guide</p>
      <h1 className="mt-3 font-display text-4xl font-bold tracking-tight">Rules &amp; Scoring</h1>
      <p className="mt-4 max-w-2xl font-grotesk text-[15px] leading-relaxed text-ash">
        You submit <span className="text-bone">data</span>, not code. Every obstacle is a
        real-world scraping problem — no trivia, no puzzles. Extract the data the way you
        would from a hostile production site. All data is synthetic; targets are authorized.
      </p>

      <Step n="01" title="Register your team (simple)">
        <code className="cd">POST /api/register</code> with <code className="cd">{`{ teamName }`}</code> → your team
        token. Send it as <code className="cd">Authorization: Bearer &lt;token&gt;</code> to the targets and
        the submit endpoint (download it as .txt on the register page). The
        register → verify-email → sign-in <em>account wall</em> is part of Site 01
        (OmniCorp), not platform friction — solve the signup CAPTCHA, read the code
        in any burner inbox, then sign in.
      </Step>

      <Step n="02" title="Breach each target">
        Seven targets, escalating. Each forces real techniques — session/cookie management,
        headless-stealth &amp; fingerprint spoofing, proxy/VPN for geo, OCR, hidden/background
        APIs (<code className="cd">curl_cffi</code>), audio STT, humanized behavior, and polite
        concurrency with backoff. Origins are throttled and some are deliberately slow.
      </Step>

      <Step n="03" title="Submit your data">
        <pre className="mt-3 overflow-auto rounded-sm border border-edge bg-void p-4 text-xs leading-relaxed text-ash">
{`POST /api/submit/<challenge>
Authorization: Bearer <token>
Content-Type: application/json

{ "scrapeToken": "<per-team token from a detail page>",
  "data": { "<records>": [ { ...scraped fields, incl. OCR'd & hidden-API fields } ] } }`}
        </pre>
        <div className="mt-4 overflow-hidden rounded-sm border border-edge">
          <table className="w-full font-mono text-[12px]">
            <thead className="bg-panel text-left text-[10px] uppercase tracking-wider text-ash-dim">
              <tr><th className="px-3 py-2">#</th><th className="px-3 py-2">target</th><th className="px-3 py-2">submit / data key</th><th className="px-3 py-2">obstacles</th></tr>
            </thead>
            <tbody className="divide-y divide-edge/60 text-ash">
              {TARGETS.map((t) => (
                <tr key={t.id}>
                  <td className="px-3 py-2 text-ash-dim">{t.n}</td>
                  <td className="px-3 py-2 text-bone">{t.name}</td>
                  <td className="px-3 py-2 text-signal">/{t.submit} · {t.key}</td>
                  <td className="px-3 py-2 text-[11px]">{t.obstacles}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3">Submit as often as you like — only your best run counts.</p>
      </Step>

      <Step n="04" title="How you're scored">
        <ul className="mt-2 space-y-3">
          <Scored color="text-signal" label="Completeness — primary">records &amp; fields matched vs hidden ground truth; OCR/text fields use fuzzy matching so minor errors still earn partial credit.</Scored>
          <Scored color="text-amber" label="Speed — tiebreak">time from first authenticated request to best submission.</Scored>
          <Scored color="text-lime-300" label="Stealth — modifier">request-timing humanization. Hammering or perfectly-periodic traffic grades poorly, like a real bot would be caught.</Scored>
        </ul>
      </Step>

      <div className="mt-12 rounded-md border border-amber/30 bg-amber/5 p-5">
        <p className="font-mono text-xs uppercase tracking-widest text-amber">⚠ fragile origins</p>
        <p className="mt-2 font-grotesk text-sm text-ash">
          Every target rate-limits per (token, IP). Too much concurrency from one identity trips an
          escalating circuit breaker (429 → 503). Distribute workers across proxies/VMs and back off —
          exactly what you&apos;d do against a real target.
        </p>
      </div>
    </div>
  );
}

function Step({ n, title, children }: { n: string; title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10 border-t border-edge pt-6">
      <div className="flex items-baseline gap-3">
        <span className="font-display text-2xl font-bold text-ash-dim">{n}</span>
        <h2 className="font-display text-xl font-semibold text-bone">{title}</h2>
      </div>
      <div className="mt-3 space-y-2 font-grotesk text-[15px] leading-relaxed text-ash [&_.cd]:rounded-sm [&_.cd]:bg-panel [&_.cd]:px-1.5 [&_.cd]:py-0.5 [&_.cd]:font-mono [&_.cd]:text-[0.8em] [&_.cd]:text-signal">
        {children}
      </div>
    </section>
  );
}

function Scored({ color, label, children }: { color: string; label: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className={`mt-1 select-none font-mono text-xs ${color}`}>■</span>
      <span><span className={`font-mono text-xs uppercase tracking-wider ${color}`}>{label}</span><br />{children}</span>
    </li>
  );
}
