import Link from "next/link";

export const metadata = {
  title: "The Syndicate — Private Registry",
};

export default function SyndicateLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="grain relative flex min-h-screen flex-col text-bone2"
      style={{ background: "var(--color-noir)" }}
    >
      <div className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(100%_70%_at_50%_0%,rgba(201,52,46,0.07),transparent_55%)]" />

      <header className="relative z-10 border-b border-noir-edge">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Link href="/syndicate" className="flex items-center gap-3">
            <span className="font-elite text-xl tracking-tight text-bone2">
              THE SYNDICATE
            </span>
            <span className="hidden font-mono text-[10px] uppercase tracking-[0.3em] text-blood-dim sm:inline">
              private registry
            </span>
          </Link>
          <nav className="flex items-center gap-5 font-mono text-[11px] uppercase tracking-wider text-noir-muted">
            <Link href="/syndicate/registry" className="hover:text-blood">Registry</Link>
            <Link href="/syndicate/inner-circle" className="hover:text-blood">Inner Circle</Link>
            <Link href="/" className="text-noir-muted/60 hover:text-bone2">exit</Link>
          </nav>
        </div>
      </header>

      <main className="relative z-10 flex-1">{children}</main>

      <footer className="relative z-10 border-t border-noir-edge px-6 py-6">
        <div className="mx-auto max-w-5xl font-mono text-[11px] text-noir-muted/70">
          No names leave this room. All records synthetic. ·{" "}
          <Link href="/" className="text-blood-dim hover:text-blood">← greynet</Link>
        </div>
      </footer>
    </div>
  );
}
