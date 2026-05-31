import Link from "next/link";

type Target = {
  status: "live" | "soon";
  index: string;
  difficulty: number; // 1..6
  difficultyLabel: string;
  codename: string;
  title: string;
  theme: string;
  href?: string;
  techniques: string[];
};

const MAX_DIFF = 7;

const TARGETS: Target[] = [
  {
    status: "live", index: "01", difficulty: 1, difficultyLabel: "ENTRY", codename: "OMNICORP",
    title: "OmniCorp Careers", theme: "Dystopian megacorp job portal", href: "/megacorp",
    techniques: ["Signup CAPTCHA + email-verify + signin wall", "OCR salary & email images", "Hidden JSON API", "600 listings · 6 regions", "Geo-locked region (proxy)", "Fragile origin — don't hammer"],
  },
  {
    status: "live", index: "02", difficulty: 2, difficultyLabel: "LOW", codename: "SALVAGE",
    title: "Abyssal Salvage", theme: "Deep-sea shipwreck registry", href: "/salvage",
    techniques: ["Sonar firewall: slow origin + backoff", "Muddy sonar-log OCR (coords)", "Hover-to-load nested manifests (AJAX)", "Pagination + throttling → concurrency"],
  },
  {
    status: "live", index: "03", difficulty: 3, difficultyLabel: "ELEVATED", codename: "SYNDICATE",
    title: "The Syndicate", theme: "Underground bounty registry", href: "/syndicate",
    techniques: ["Behavioral mouse-movement gate", "Scanned dossier PDFs (OCR)", "Audio CAPTCHA — Whisper / STT", "Voice-locked inner circle"],
  },
  {
    status: "live", index: "04", difficulty: 4, difficultyLabel: "HIGH", codename: "EYE-SKY",
    title: "Eye in the Sky", theme: "Vegas high-roller ledger", href: "/casino",
    techniques: ["Partner-hotel cookie trust chain", "Fingerprint spoof (en-US / LA tz)", "Floor-surveillance behavioral gate", "Watermarked OCR slips", "US-only geo · live-odds scaling"],
  },
  {
    status: "live", index: "05", difficulty: 5, difficultyLabel: "SEVERE", codename: "SPECIMEN",
    title: "Specimen Registry", theme: "Classified clinical database", href: "/specimen",
    techniques: ["Multi-round vision-grid CAPTCHA (CLIP/SigLIP)", "Fingerprint gate (curl_cffi)", "Messy medical-chart OCR", "Deeply nested hidden API"],
  },
  {
    status: "live", index: "06", difficulty: 6, difficultyLabel: "CRITICAL", codename: "NULLBAZAAR",
    title: "//NULLBAZAAR", theme: "Dark-web compute auction", href: "/blackmarket",
    techniques: ["Burner-email registration", "Geo-block (proxy out of US/EU)", "Audio CAPTCHA wall (STT)", "Fingerprint background-JSON (curl_cffi)", "Expiring request token + receipt OCR", "Nearly every technique at once"],
  },
  {
    status: "live", index: "07", difficulty: 7, difficultyLabel: "APEX", codename: "STATEHOUSE",
    title: "Statehouse Registry", theme: "Secretary of State business-entity search", href: "/statehouse",
    techniques: ["US-only WAF (proxy in)", "Arithmetic OCR CAPTCHA (+ − × ÷)", "ASP.NET __VIEWSTATE / __doPostBack pagination", "Registered-agent email OCR", "Honeypot form field"],
  },
];

export default function HubPage() {
  return (
    <div className="mx-auto max-w-6xl px-6">
      <section className="grid gap-8 py-20 lg:grid-cols-[1.4fr_1fr] lg:items-end">
        <div>
          <p className="rise font-mono text-xs uppercase tracking-[0.35em] text-signal-dim">
            navigating the grey · single worker → multi-vm
          </p>
          <h1 className="rise mt-5 font-display text-5xl font-bold leading-[0.98] tracking-tight sm:text-6xl" style={{ animationDelay: "60ms" }}>
            Submit the<br /><span className="text-signal glow-signal">data</span>, not the code.
          </h1>
          <p className="rise mt-6 max-w-xl font-grotesk text-[15px] leading-relaxed text-ash" style={{ animationDelay: "120ms" }}>
            Seven target sites of escalating hostility — session gates, fingerprinting,
            OCR-only fields, hidden APIs, geo-walls, audio CAPTCHAs, behavioral
            surveillance, burner-email registration, and a fragile origin that buckles
            if you hammer it. Breach the defenses, extract the most complete intel, and
            our engine scores you live.
          </p>
          <div className="rise mt-8 flex flex-wrap items-center gap-3 font-mono text-sm" style={{ animationDelay: "180ms" }}>
            <Link href="/register" className="box-glow rounded-sm bg-signal px-5 py-2.5 font-semibold text-void transition hover:brightness-110">./register --team</Link>
            <Link href="/rules" className="rounded-sm border border-edge-bright px-5 py-2.5 text-bone transition hover:border-signal hover:text-signal">read the brief</Link>
            <Link href="/learn" className="rounded-sm border border-edge-bright px-5 py-2.5 text-bone transition hover:border-signal hover:text-signal">learn the techniques</Link>
          </div>
        </div>
        <div className="rise rounded-md border border-edge bg-carbon/80 p-5 font-mono text-xs shadow-2xl" style={{ animationDelay: "240ms" }}>
          <div className="mb-3 flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-danger/70" /><span className="h-2.5 w-2.5 rounded-full bg-amber/70" /><span className="h-2.5 w-2.5 rounded-full bg-signal/70" />
            <span className="ml-2 text-ash-dim">greynet@console</span>
          </div>
          <pre className="leading-relaxed text-ash">
            <span className="text-signal">$</span> POST /api/submit/blackmarket{"\n"}
            <span className="text-ash-dim">  scrapeToken: </span><span className="text-amber">a91f…</span>{"\n"}
            <span className="text-ash-dim">  lots: </span><span className="text-bone">[ 60 sealed ]</span>{"\n\n"}
            <span className="text-signal">›</span> completeness <span className="text-bone">96.4%</span>{"\n"}
            <span className="text-signal">›</span> stealth <span className="text-bone">A</span>{"\n"}
            <span className="text-signal">›</span> rank <span className="text-signal caret">#1</span>
          </pre>
        </div>
      </section>

      <section className="pb-10">
        <div className="flex items-end justify-between border-b border-edge pb-3">
          <h2 className="font-mono text-xs uppercase tracking-[0.3em] text-ash">threat ladder</h2>
          <span className="font-mono text-[11px] text-ash-dim">difficulty increases →</span>
        </div>
        <div className="mt-5 grid grid-cols-4 gap-3 lg:grid-cols-7">
          {TARGETS.map((t) => <RampStep key={t.index} t={t} />)}
        </div>
      </section>

      <section className="pb-24">
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {TARGETS.map((t, i) => <Dossier key={t.index} t={t} wide={i === TARGETS.length - 1} />)}
        </div>
      </section>
    </div>
  );
}

function DiffBars({ level }: { level: number }) {
  return (
    <div className="flex items-end gap-0.5" aria-label={`difficulty ${level} of ${MAX_DIFF}`}>
      {Array.from({ length: MAX_DIFF }, (_, i) => i + 1).map((n) => (
        <span key={n} className={`w-1 rounded-sm ${n <= level ? "bg-signal" : "bg-edge"}`} style={{ height: `${5 + n * 2.5}px` }} />
      ))}
    </div>
  );
}

function RampStep({ t }: { t: Target }) {
  return (
    <Link href={t.href ?? "#"} className="relative block overflow-hidden rounded-sm border border-signal/30 bg-carbon/60 p-4 transition hover:border-signal">
      <div className="absolute bottom-0 left-0 h-1 bg-signal/60" style={{ width: `${(t.difficulty / MAX_DIFF) * 100}%` }} />
      <div className="flex items-center justify-between">
        <span className="font-display text-2xl font-bold text-ash-dim">{t.index}</span>
        <DiffBars level={t.difficulty} />
      </div>
      <p className="mt-2 font-mono text-[10px] uppercase tracking-widest text-signal-dim">{t.difficultyLabel}</p>
      <p className="font-mono text-xs text-ash">{t.codename}</p>
    </Link>
  );
}

function Dossier({ t, wide }: { t: Target; wide?: boolean }) {
  const card = (
    <div className={`group relative flex h-full rounded-md border border-signal/30 bg-carbon p-6 transition hover:border-signal hover:box-glow ${wide ? "flex-col md:flex-row md:items-start md:gap-10" : "flex-col"}`}>
      <div className={wide ? "md:w-2/5 md:shrink-0" : ""}>
        <div className="flex items-center justify-between font-mono text-[11px]">
          <span className="tracking-[0.3em] text-ash-dim">TARGET·{t.index}{wide ? " · APEX" : ""}</span>
          <span className="rounded-sm bg-signal/15 px-2 py-0.5 uppercase tracking-wider text-signal">● {t.difficultyLabel}</span>
        </div>
        <h3 className="mt-4 font-display text-2xl font-bold tracking-tight text-bone">{t.title}</h3>
        <p className="font-grotesk text-sm text-ash">{t.theme}</p>
        {wide && <p className="mt-3 max-w-sm font-grotesk text-[13px] leading-relaxed text-ash">The capstone — only finishes in time with concurrency and a fleet of VMs.</p>}
      </div>
      <div className={`flex flex-col ${wide ? "mt-6 md:mt-0 md:flex-1" : "flex-1"}`}>
        <ul className={`flex-1 space-y-2 font-mono text-[13px] text-bone/85 ${wide ? "mt-1 sm:columns-2 sm:gap-x-10 [&>li]:break-inside-avoid" : "mt-5"}`}>
          {t.techniques.map((tech) => <li key={tech} className="flex gap-2"><span className="text-signal-dim">▸</span>{tech}</li>)}
        </ul>
        <span className="mt-5 inline-flex items-center gap-2 font-mono text-sm font-semibold text-signal">breach target<span className="transition group-hover:translate-x-1">→</span></span>
      </div>
    </div>
  );
  const cls = wide ? "md:col-span-2 lg:col-span-3" : "";
  return t.href ? <Link href={t.href} className={cls}>{card}</Link> : <div className={cls}>{card}</div>;
}
