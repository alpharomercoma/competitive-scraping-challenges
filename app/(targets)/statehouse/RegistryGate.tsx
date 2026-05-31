"use client";

import { useState } from "react";

/** Handles the two pre-search gates: team-token activation (reg_team cookie) and
 *  the arithmetic OCR CAPTCHA (reg_math_ok cookie). A scraper does both via the
 *  /api/statehouse/enter and /api/statehouse/captcha endpoints. */
export default function RegistryGate({ active }: { active: boolean }) {
  const [token, setToken] = useState("");
  const [teamOk, setTeamOk] = useState(active);
  const [teamName, setTeamName] = useState<string | null>(null);

  const [captcha, setCaptcha] = useState<{ captchaId: string; url: string } | null>(null);
  const [answer, setAnswer] = useState("");
  const [mathOk, setMathOk] = useState(false);
  const [err, setErr] = useState("");

  async function activate() {
    setErr("");
    const r = await fetch("/api/statehouse/enter", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token: token.trim() }),
    });
    const d = await r.json();
    if (r.ok) { setTeamOk(true); setTeamName(d.teamName); } else setErr("Invalid team token.");
  }

  async function loadCaptcha() {
    setErr("");
    const d = await (await fetch("/api/statehouse/captcha")).json();
    setCaptcha(d);
    setAnswer("");
  }

  async function submitCaptcha() {
    if (!captcha) return;
    setErr("");
    const r = await fetch("/api/statehouse/captcha", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ captchaId: captcha.captchaId, answer: Number(answer) }),
    });
    if (r.ok) setMathOk(true);
    else { setErr("Incorrect — recompute the equation."); void loadCaptcha(); }
  }

  return (
    <div className="rounded border border-[#cfd9e2] bg-white p-4 text-[13px]">
      <div className="font-semibold text-[#0b3d62]">Access verification</div>
      <ol className="mt-2 space-y-3">
        <li className="flex flex-wrap items-center gap-2">
          <span className={`grid h-5 w-5 place-items-center rounded-full text-[11px] text-white ${teamOk ? "bg-[#2e7d4f]" : "bg-[#9aa7b4]"}`}>1</span>
          {teamOk ? (
            <span className="text-[#2e7d4f]">Filer credential active{teamName ? ` · ${teamName}` : ""}</span>
          ) : (
            <>
              <input value={token} onChange={(e) => setToken(e.target.value)} placeholder="team token"
                className="w-56 rounded border border-[#cfd9e2] px-2 py-1 font-mono text-[12px] outline-none focus:border-[#0b3d62]" />
              <button onClick={activate} disabled={token.trim().length < 10}
                className="rounded bg-[#0b3d62] px-3 py-1 text-white disabled:opacity-40">Activate</button>
            </>
          )}
        </li>
        <li className="flex flex-wrap items-center gap-2">
          <span className={`grid h-5 w-5 place-items-center rounded-full text-[11px] text-white ${mathOk ? "bg-[#2e7d4f]" : "bg-[#9aa7b4]"}`}>2</span>
          {mathOk ? (
            <span className="text-[#2e7d4f]">Search verification cleared</span>
          ) : captcha ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={captcha.url} alt="verification" width={140} height={48} className="rounded border border-[#cfd9e2]" />
              <input value={answer} onChange={(e) => setAnswer(e.target.value)} inputMode="numeric" placeholder="= ?"
                className="w-20 rounded border border-[#cfd9e2] px-2 py-1 font-mono text-[12px] outline-none focus:border-[#0b3d62]" />
              <button onClick={submitCaptcha} disabled={answer.trim() === ""} className="rounded bg-[#0b3d62] px-3 py-1 text-white disabled:opacity-40">Verify</button>
              <button onClick={loadCaptcha} className="text-[12px] text-[#5a6b7b] underline">new image</button>
            </>
          ) : (
            <button onClick={loadCaptcha} className="rounded bg-[#0b3d62] px-3 py-1 text-white">Get verification image</button>
          )}
        </li>
      </ol>
      {err && <p className="mt-2 text-[12px] text-[#b3261e]">{err}</p>}
    </div>
  );
}
