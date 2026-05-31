"use client";

import Link from "next/link";
import { useState } from "react";

export function TeamActivate({ active }: { active: boolean }) {
  const [token, setToken] = useState("");
  const [ok, setOk] = useState(active);
  const [name, setName] = useState<string | null>(null);
  async function go() {
    const r = await fetch("/api/team/activate", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ token: token.trim() }),
    });
    const d = await r.json();
    if (r.ok) { setOk(true); setName(d.teamName); }
  }
  if (ok) return <span className="border border-teal-500/40 bg-teal-500/10 px-3 py-1.5 text-[11px] text-teal-300">tracking{name ? ` · ${name}` : ""}</span>;
  return (
    <div className="flex gap-2">
      <input value={token} onChange={(e) => setToken(e.target.value)} placeholder="team token"
        className="w-40 border border-teal-900 bg-black/30 px-2 py-1.5 text-[11px] text-teal-100 outline-none focus:border-teal-400" />
      <button onClick={go} disabled={token.trim().length < 10}
        className="border border-teal-500/50 bg-teal-500/10 px-3 py-1.5 text-[11px] uppercase tracking-wider text-teal-300 hover:bg-teal-500 hover:text-black disabled:opacity-30">activate</button>
    </div>
  );
}

type Manifest = { primaryCargo: string; tonnage: number; recoveredPct: number };

export function HoverRow({ uuid, hull, vesselClass, ocean, sankYear, depthM }: {
  uuid: string; hull: string; vesselClass: string; ocean: string; sankYear: number; depthM: number;
}) {
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [loading, setLoading] = useState(false);
  async function load() {
    if (manifest || loading) return;
    setLoading(true);
    try {
      const r = await fetch(`/api/salvage/manifest/${uuid}`, { headers: { "X-Requested-With": "XMLHttpRequest" } });
      if (r.ok) setManifest((await r.json()).manifest);
    } finally { setLoading(false); }
  }
  return (
    <div onMouseEnter={load} className="group border-t border-teal-900/50 px-5 py-4 transition hover:bg-teal-500/5">
      <div className="flex items-center justify-between">
        <Link href={`/salvage/${uuid}`} className="font-semibold text-teal-100 hover:text-teal-300">{hull}</Link>
        <span className="text-[11px] text-teal-600">{sankYear} · {depthM}m</span>
      </div>
      <p className="mt-0.5 text-[11px] uppercase tracking-wider text-teal-600">{vesselClass} · {ocean}</p>
      <div className="mt-2 text-[11px] text-teal-400">
        {manifest ? (
          <span>⌑ manifest: {manifest.primaryCargo || "cargo unlisted"} · {manifest.tonnage}t · {manifest.recoveredPct}% recovered</span>
        ) : loading ? (
          <span className="text-teal-700">loading manifest…</span>
        ) : (
          <span className="text-teal-800 group-hover:text-teal-600">hover to load manifest (XHR endpoint — needs X-Requested-With)</span>
        )}
      </div>
    </div>
  );
}
