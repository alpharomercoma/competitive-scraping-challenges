import Link from "next/link";

export const metadata = { title: "Anomalous Specimen Registry — RESTRICTED" };

export default function SpecimenLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col text-vault-bone" style={{ background: "var(--color-vault)" }}>
      {/* hazard strip */}
      <div
        className="relative z-10 h-1.5"
        style={{
          backgroundImage:
            "repeating-linear-gradient(45deg, var(--color-hazard) 0 14px, #0a0d0e 14px 28px)",
          opacity: 0.8,
        }}
      />
      <header className="relative z-10 border-b border-vault-edge bg-vault/80 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Link href="/specimen" className="flex items-center gap-3">
            <span className="font-display text-lg font-bold tracking-tight text-vault-bone">
              ANOMALY<span className="text-clinical">·</span>REGISTRY
            </span>
            <span className="hidden font-mono text-[10px] uppercase tracking-[0.3em] text-hazard sm:inline">
              restricted // level 4
            </span>
          </Link>
          <nav className="flex items-center gap-5 font-mono text-[11px] uppercase tracking-wider text-vault-muted">
            <Link href="/specimen" className="hover:text-clinical">Index</Link>
            <Link href="/" className="text-vault-muted/60 hover:text-vault-bone">exit</Link>
          </nav>
        </div>
      </header>
      <main className="relative z-10 flex-1">{children}</main>
      <footer className="relative z-10 border-t border-vault-edge px-6 py-6">
        <div className="mx-auto max-w-5xl font-mono text-[11px] text-vault-muted/70">
          Property of the Directorate. Unauthorized access logged. All records synthetic. ·{" "}
          <Link href="/" className="text-clinical hover:underline">← greynet</Link>
        </div>
      </footer>
    </div>
  );
}
