"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export default function OmniCorpLanding() {
  const [stage, setStage] = useState<"register" | "verify" | "signin" | "in">("register");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [token, setToken] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [botFlags, setBotFlags] = useState<string[]>([]);
  const [delivery, setDelivery] = useState<"smtp" | "inbox">("inbox");
  const [inbox, setInbox] = useState<{ subject: string; text: string }[]>([]);
  const [captcha, setCaptcha] = useState<{ captchaId: string; url: string } | null>(null);
  const [captchaText, setCaptchaText] = useState("");

  async function loadCaptcha() {
    try {
      const r = await fetch("/api/megacorp/account/captcha", { cache: "no-store" });
      setCaptcha(await r.json());
      setCaptchaText("");
    } catch { /* ignore */ }
  }

  async function loadInbox() {
    try {
      const r = await fetch(`/api/mail/inbox?address=${encodeURIComponent(email.trim())}`, { cache: "no-store" });
      const d = await r.json();
      setInbox(d.messages ?? []);
    } catch { /* ignore */ }
  }

  useEffect(() => {
    const id = setTimeout(() => {
      const flags: string[] = [];
      const nav = navigator as Navigator & { webdriver?: boolean };
      if (nav.webdriver) flags.push("navigator.webdriver");
      if (/HeadlessChrome/.test(navigator.userAgent)) flags.push("HeadlessChrome");
      if (navigator.plugins?.length === 0) flags.push("no plugins");
      setBotFlags(flags);
      loadCaptcha();
    }, 0);
    return () => clearTimeout(id);
  }, []);

  async function call(url: string, payload: object): Promise<{ ok: boolean; data: Record<string, unknown> }> {
    setBusy(true); setErr(null); setMsg(null);
    try {
      const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
      const data = await r.json();
      if (!r.ok) setErr(String(data.error ?? "Failed."));
      return { ok: r.ok, data };
    } finally { setBusy(false); }
  }

  async function doRegister(e: React.FormEvent) {
    e.preventDefault();
    const { ok, data } = await call("/api/megacorp/account/register", {
      email: email.trim(), password, captchaId: captcha?.captchaId, captchaText: captchaText.trim(),
    });
    if (!ok) { loadCaptcha(); return; } // refresh the single-use captcha
    if (ok) {
      const mode = (data.delivery as "smtp" | "inbox") ?? "inbox";
      setDelivery(mode);
      setStage("verify");
      if (mode === "smtp") {
        setMsg(`A real email was sent to ${email}. Read the code in your burner inbox (mailinator / temp-mail / …).`);
      } else {
        setMsg(`No external email configured — your code is in the self-hosted burner inbox below.`);
        await loadInbox();
      }
    }
  }
  async function doVerify(e: React.FormEvent) {
    e.preventDefault();
    const { ok } = await call("/api/megacorp/account/verify", { email: email.trim(), code: code.trim() });
    if (ok) { setStage("signin"); setMsg("Account verified. Sign in to continue."); }
  }
  async function doLogin(e: React.FormEvent) {
    e.preventDefault();
    const { ok, data } = await call("/api/megacorp/account/login", { email: email.trim(), password, token: token.trim() || undefined });
    if (ok) { setStage("in"); setMsg(data.identified ? `Signed in — scoring as ${data.teamName}.` : "Signed in (browsing anonymously)."); }
  }

  return (
    <div className="mx-auto max-w-6xl px-6">
      {botFlags.length > 0 && (
        <div className="mt-5 flex items-start gap-3 border border-omni-teal/40 bg-omni-teal/5 px-4 py-3 font-mono text-xs text-omni-ink">
          <span className="text-omni-teal">◷</span>
          <span><span className="uppercase tracking-wider text-omni-teal">Compliance notice</span> — automated client characteristics detected ({botFlags.join(", ")}).</span>
        </div>
      )}

      <section className="grid items-start gap-12 py-16 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-omni-teal">OmniCorp Talent Division</p>
          <h1 className="mt-5 font-serif text-6xl font-light leading-[0.95] tracking-tight text-omni-ink">Build the<br /><span className="italic">inevitable</span> future.</h1>
          <p className="mt-6 max-w-lg text-[17px] leading-relaxed text-omni-muted">
            Our unlisted, high-compensation requisitions are visible to verified candidates only.
            Create an account, confirm your email, and sign in to browse before Legal pulls them.
          </p>
          <p className="mt-4 font-mono text-[12px] text-omni-muted">
            Scrapers: this is a real register → verify-email → sign-in wall. Use any online burner
            email (mailinator, temp-mail, …) to receive the code, then carry the session cookie.
          </p>
          {stage === "in" && (
            <Link href="/megacorp/careers" className="mt-8 inline-block bg-omni-ink px-6 py-3 font-mono text-xs uppercase tracking-[0.18em] text-paper transition hover:bg-omni-teal">
              View open requisitions →
            </Link>
          )}
        </div>

        {/* Account card */}
        <div className="border border-rule bg-white/60">
          <div className="border-b border-rule px-6 py-3">
            <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-omni-muted">
              Form OC-2 · Candidate Account {stage !== "register" && `· ${stage}`}
            </p>
          </div>
          <div className="px-6 py-6">
            {stage === "register" && (
              <form onSubmit={doRegister} className="space-y-3">
                <h2 className="font-serif text-xl text-omni-ink">Create your account</h2>
                <Input label="email (burner ok)" value={email} onChange={setEmail} placeholder="you@temp-mail.org" type="email" />
                <Input label="password" value={password} onChange={setPassword} placeholder="••••••" type="password" />
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-omni-muted">enter the characters</span>
                  <div className="mt-1 flex items-center gap-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {captcha && <img src={captcha.url} alt="signup captcha" width={220} height={80} className="border border-rule" />}
                    <button type="button" onClick={loadCaptcha} className="font-mono text-[10px] text-omni-teal underline">↻</button>
                  </div>
                  <input value={captchaText} onChange={(e) => setCaptchaText(e.target.value)} placeholder="captcha"
                    className="mt-2 w-full border border-rule bg-paper px-3 py-2 font-mono text-sm uppercase tracking-widest text-omni-ink outline-none focus:border-omni-teal" />
                </div>
                <Submit busy={busy} label="register →" disabled={!email.includes("@") || password.length < 6 || captchaText.trim().length < 4} />
              </form>
            )}
            {stage === "verify" && (
              <form onSubmit={doVerify} className="space-y-3">
                <h2 className="font-serif text-xl text-omni-ink">Verify your email</h2>
                {delivery === "inbox" ? (
                  <div className="border border-rule bg-paper p-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-omni-muted">self-hosted inbox · {email}</span>
                      <button type="button" onClick={loadInbox} className="font-mono text-[10px] text-omni-teal underline">↻ refresh</button>
                    </div>
                    {inbox.length === 0 ? (
                      <p className="mt-2 font-mono text-[11px] text-omni-muted">empty — hit refresh.</p>
                    ) : inbox.map((m, i) => (
                      <pre key={i} className="mt-2 whitespace-pre-wrap font-mono text-[11px] text-omni-ink">{m.text}</pre>
                    ))}
                  </div>
                ) : (
                  <p className="font-mono text-[11px] text-omni-muted">A real email was sent — read the code in your burner inbox (mailinator / temp-mail / …).</p>
                )}
                <Input label="6-digit code" value={code} onChange={setCode} placeholder="000000" />
                <Submit busy={busy} label="verify →" disabled={code.trim().length < 6} />
              </form>
            )}
            {stage === "signin" && (
              <form onSubmit={doLogin} className="space-y-3">
                <h2 className="font-serif text-xl text-omni-ink">Sign in</h2>
                <Input label="email" value={email} onChange={setEmail} type="email" />
                <Input label="password" value={password} onChange={setPassword} type="password" />
                <Input label="greynet team token (to record your score)" value={token} onChange={setToken} placeholder="eyJhbGciOi…" />
                <Submit busy={busy} label="sign in →" disabled={!email.includes("@") || password.length < 6} />
              </form>
            )}
            {stage === "in" && <p className="font-serif text-lg text-omni-ink">Welcome back. The careers portal is unlocked for this session.</p>}
            {msg && <p className="mt-3 text-sm text-omni-teal">{msg}</p>}
            {err && <p className="mt-3 text-sm text-red-600">{err}</p>}
          </div>
        </div>
      </section>
    </div>
  );
}

function Input({ label, value, onChange, placeholder, type = "text" }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string }) {
  return (
    <label className="block">
      <span className="font-mono text-[10px] uppercase tracking-wider text-omni-muted">{label}</span>
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
        className="mt-1 w-full border border-rule bg-paper px-3 py-2 font-mono text-sm text-omni-ink outline-none focus:border-omni-teal" />
    </label>
  );
}
function Submit({ busy, label, disabled }: { busy: boolean; label: string; disabled: boolean }) {
  return (
    <button type="submit" disabled={busy || disabled}
      className="w-full bg-omni-ink py-2.5 font-mono text-[11px] uppercase tracking-[0.18em] text-paper transition hover:bg-omni-teal disabled:opacity-30">
      {busy ? "…" : label}
    </button>
  );
}
