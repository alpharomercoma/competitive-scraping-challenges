"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { solvePow } from "@/lib/altcha-solve";

const HOTELS = ["mirage-royale", "oasis-grand", "zenith-tower"];

export default function ThePit() {
  const [token, setToken] = useState("");
  const [teamOk, setTeamOk] = useState(false);
  const [comps, setComps] = useState<Record<string, boolean>>({});
  const [fp, setFp] = useState<{ locale: string; tz: string }>({ locale: "", tz: "" });
  const [floor, setFloor] = useState<"idle" | "ok" | "fail">("idle");
  const [pow, setPow] = useState<"idle" | "solving" | "ok" | "fail">("idle");
  const [powInfo, setPowInfo] = useState("");
  const samples = useRef<{ x: number; y: number; t: number }[]>([]);
  const scrolls = useRef(0);
  const dwellStart = useRef(0);
  const start = useRef(0);

  useEffect(() => {
    dwellStart.current = performance.now();
    const onScroll = () => { scrolls.current++; };
    window.addEventListener("scroll", onScroll);
    // Read the browser fingerprint off the synchronous effect path.
    const id = setTimeout(() => {
      const locale = navigator.language;
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      document.cookie = `tz=${tz}; path=/; max-age=1800`;
      setFp({ locale, tz });
    }, 0);
    return () => { window.removeEventListener("scroll", onScroll); clearTimeout(id); };
  }, []);

  const onMove = useCallback((e: React.MouseEvent) => {
    if (start.current === 0) start.current = performance.now();
    samples.current.push({ x: e.clientX, y: e.clientY, t: Math.round(performance.now() - start.current) });
  }, []);

  async function activate() {
    const r = await fetch("/api/team/activate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token: token.trim() }) });
    setTeamOk(r.ok);
  }
  async function visit(hotel: string) {
    const r = await fetch(`/api/casino/partner/${hotel}`, { method: "POST" });
    if (r.ok) setComps((c) => ({ ...c, [hotel]: true }));
  }
  async function passFloor() {
    const dwellMs = Math.round(performance.now() - dwellStart.current);
    const r = await fetch("/api/casino/floor", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ mouse: samples.current.slice(-400), scrolls: scrolls.current, dwellMs }),
    });
    setFloor(r.ok ? "ok" : "fail");
  }
  async function solveCage() {
    setPow("solving");
    setPowInfo("fetching challenge…");
    try {
      const ch = await (await fetch("/api/casino/pow")).json();
      const memMb = Math.round((ch?.parameters?.memoryCost ?? 19456) / 1024);
      setPowInfo(`grinding Argon2id (${memMb} MB/attempt)…`);
      const sol = await solvePow(ch, 5_000, (n) => setPowInfo(`grinding Argon2id (${memMb} MB/attempt)… ${n} hashes`));
      if (!sol) { setPow("fail"); setPowInfo("no solution in range"); return; }
      const r = await fetch("/api/casino/pow", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ challenge: ch, solution: sol }),
      });
      if (r.ok) { setPow("ok"); setPowInfo(`cleared in ${sol.counter.toLocaleString()} hashes / ${sol.time}ms`); }
      else { setPow("fail"); setPowInfo("cage rejected the proof"); }
    } catch {
      setPow("fail"); setPowInfo("solver error");
    }
  }

  const fpOk = fp.locale.startsWith("en-US") && fp.tz === "America/Los_Angeles";
  const allComps = HOTELS.every((h) => comps[h]);

  return (
    <div onMouseMove={onMove} className="mx-auto max-w-3xl px-6 py-14">
      <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-amber-500">pit boss heuristics</p>
      <h1 className="mt-3 font-serif text-5xl leading-tight text-amber-100">Earn your seat at the table.</h1>
      <p className="mt-4 max-w-xl font-mono text-sm leading-relaxed text-amber-300/80">
        The cage doesn&apos;t open for data miners. Build trust like a real US whale: cache comp
        cookies at the partner hotels, look like a Vegas tourist (en-US / America/Los_Angeles),
        and wander the floor before you approach. Then read the VIP ledger.
      </p>

      <ol className="mt-8 space-y-4">
        <Step n={1} done={teamOk} title="Activate your operator token">
          <div className="flex gap-2">
            <input value={token} onChange={(e) => setToken(e.target.value)} placeholder="team token"
              className="w-56 border border-amber-500/30 bg-black/40 px-2 py-1.5 font-mono text-[11px] text-amber-100 outline-none focus:border-amber-400" />
            <Btn onClick={activate}>activate</Btn>
          </div>
        </Step>

        <Step n={2} done={allComps} title="Prefetch comp cookies (partner hotels)">
          <div className="flex flex-wrap gap-2">
            {HOTELS.map((h) => (
              <button key={h} onClick={() => visit(h)}
                className={`border px-3 py-1.5 font-mono text-[11px] ${comps[h] ? "border-amber-400 bg-amber-400/15 text-amber-200" : "border-amber-500/30 text-amber-400 hover:border-amber-400"}`}>
                {comps[h] ? "✓ " : ""}{h}
              </button>
            ))}
          </div>
        </Step>

        <Step n={3} done={fpOk} title="Fingerprint: look like a US/LA tourist">
          <p className="font-mono text-[11px] text-amber-300/80">
            detected locale <span className={fp.locale.startsWith("en-US") ? "text-amber-200" : "text-red-400"}>{fp.locale || "…"}</span> · timezone{" "}
            <span className={fp.tz === "America/Los_Angeles" ? "text-amber-200" : "text-red-400"}>{fp.tz || "…"}</span>
            {!fpOk && <span className="text-red-400"> — spoof en-US + America/Los_Angeles (Playwright locale/timezoneId, or set Accept-Language + tz cookie).</span>}
          </p>
        </Step>

        <Step n={4} done={floor === "ok"} title="Floor surveillance: wander, scroll & idle">
          <p className="font-mono text-[11px] text-amber-300/80">Move your mouse around, scroll this page a few times, linger a few seconds, then:</p>
          <div className="mt-2"><Btn onClick={passFloor}>submit floor activity</Btn>
            {floor === "fail" && <span className="ml-3 font-mono text-[11px] text-red-400">flagged — too robotic / too fast.</span>}
            {floor === "ok" && <span className="ml-3 font-mono text-[11px] text-amber-300">cleared.</span>}
          </div>
        </Step>

        <Step n={5} done={pow === "ok"} title="Cage clearance: solve the proof-of-work">
          <p className="font-mono text-[11px] text-amber-300/80">
            The cage makes every client burn CPU on an ALTCHA hashcash challenge before the ledger
            opens — a stand-in for the PoW walls real sites use to price-out high-rate scraping.
          </p>
          <div className="mt-2">
            <Btn onClick={solveCage}>{pow === "solving" ? "solving…" : "solve proof-of-work"}</Btn>
            {powInfo && <span className={`ml-3 font-mono text-[11px] ${pow === "fail" ? "text-red-400" : "text-amber-300"}`}>{powInfo}</span>}
          </div>
        </Step>
      </ol>

      <div className="mt-10 border-t border-amber-500/20 pt-6">
        {teamOk && allComps && fpOk && floor === "ok" && pow === "ok" ? (
          <Link href="/casino/ledger" className="inline-block bg-amber-400 px-6 py-3 font-mono text-xs uppercase tracking-[0.18em] text-black hover:bg-amber-300">
            → enter the VIP ledger
          </Link>
        ) : (
          <p className="font-mono text-[11px] text-amber-700">Complete all five steps (in your scraper) to unlock <code>/api/casino/ledger</code>.</p>
        )}
      </div>
    </div>
  );
}

function Step({ n, done, title, children }: { n: number; done: boolean; title: string; children: React.ReactNode }) {
  return (
    <li className={`border-l-2 pl-4 ${done ? "border-amber-400" : "border-amber-500/20"}`}>
      <p className="font-mono text-xs uppercase tracking-wider text-amber-300">{done ? "✓" : n} · {title}</p>
      <div className="mt-2">{children}</div>
    </li>
  );
}
function Btn({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return <button onClick={onClick} className="border border-amber-400/50 bg-amber-400/10 px-4 py-1.5 font-mono text-[11px] uppercase tracking-wider text-amber-200 hover:bg-amber-400 hover:text-black">{children}</button>;
}
