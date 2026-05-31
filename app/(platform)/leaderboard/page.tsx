"use client";

import { useEffect, useState } from "react";

type Row = {
  rank: number;
  teamName: string;
  completeness: number;
  accuracy: number;
  speedSeconds: number | null;
  stealthGrade: string;
};

function fmtDuration(s: number | null): string {
  if (s == null) return "—";
  if (s < 60) return `${s}s`;
  return `${Math.floor(s / 60)}m ${s % 60}s`;
}

const stealthColor: Record<string, string> = {
  A: "text-signal",
  B: "text-lime-300",
  C: "text-amber",
  D: "text-orange-400",
  F: "text-danger",
};

const CHALLENGES = [
  { id: "megacorp", label: "01 · OmniCorp" },
  { id: "salvage", label: "02 · Salvage" },
  { id: "syndicate", label: "03 · Syndicate" },
  { id: "casino", label: "04 · Eye-Sky" },
  { id: "specimen", label: "05 · Specimen" },
  { id: "asic", label: "06 · NullBazaar" },
  { id: "statehouse", label: "07 · Statehouse" },
];

export default function LeaderboardPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [updated, setUpdated] = useState<string>("");
  const [challenge, setChallenge] = useState("megacorp");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const r = await fetch(`/api/leaderboard?challenge=${challenge}`, { cache: "no-store" });
        const d = await r.json();
        if (active) {
          setRows(d.rows ?? []);
          setUpdated(new Date().toLocaleTimeString());
        }
      } catch {
        /* keep last */
      }
    }
    load();
    const id = setInterval(load, 5000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [challenge]);

  return (
    <div className="mx-auto max-w-4xl px-6 py-16">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-edge pb-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-signal-dim">
            live standings
          </p>
          <h1 className="mt-2 font-display text-4xl font-bold tracking-tight">
            The Board
          </h1>
        </div>
        <span className="flex items-center gap-2 font-mono text-[11px] text-ash-dim">
          <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-signal" />
          {updated ? `synced ${updated} · auto-refresh 5s` : "syncing…"}
        </span>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        {CHALLENGES.map((c) => (
          <button
            key={c.id}
            onClick={() => setChallenge(c.id)}
            className={`rounded-sm border px-3 py-1.5 font-mono text-xs uppercase tracking-wider transition ${
              challenge === c.id
                ? "border-signal bg-signal/10 text-signal"
                : "border-edge text-ash hover:border-signal/50 hover:text-signal"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div className="mt-6 overflow-hidden rounded-md border border-edge bg-carbon/60">
        <table className="w-full font-mono text-sm">
          <thead>
            <tr className="border-b border-edge text-left text-[11px] uppercase tracking-wider text-ash-dim">
              <th className="w-14 px-4 py-3">rank</th>
              <th className="px-4 py-3">team</th>
              <th className="px-4 py-3 text-right">complete</th>
              <th className="px-4 py-3 text-right">acc</th>
              <th className="px-4 py-3 text-right">time</th>
              <th className="px-4 py-3 text-center">stealth</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-edge/60">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-ash-dim">
                  no submissions yet for {CHALLENGES.find((c) => c.id === challenge)?.label.split(" · ")[1] ?? challenge} — <span className="text-signal">be first.</span>
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.rank} className="transition hover:bg-panel/60">
                  <td className="px-4 py-3">
                    <span
                      className={`font-display text-lg font-bold ${
                        r.rank === 1 ? "text-signal glow-signal" : "text-ash-dim"
                      }`}
                    >
                      {String(r.rank).padStart(2, "0")}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-grotesk text-[15px] font-medium text-bone">
                    {r.teamName}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <div className="hidden h-1 w-16 overflow-hidden rounded-sm bg-edge sm:block">
                        <div
                          className="h-full bg-signal"
                          style={{ width: `${Math.round(r.completeness * 100)}%` }}
                        />
                      </div>
                      <span className="text-signal">{(r.completeness * 100).toFixed(1)}%</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right text-ash">{(r.accuracy * 100).toFixed(0)}%</td>
                  <td className="px-4 py-3 text-right text-ash">{fmtDuration(r.speedSeconds)}</td>
                  <td className="px-4 py-3 text-center">
                    <span className={`font-bold ${stealthColor[r.stealthGrade] ?? "text-ash"}`}>
                      {r.stealthGrade}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <p className="mt-4 font-mono text-[11px] text-ash-dim">
        completeness ranks · speed &amp; stealth break ties · only your best run counts
      </p>
    </div>
  );
}
