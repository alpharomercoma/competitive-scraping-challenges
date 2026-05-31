import Link from "next/link";

export const metadata = { title: "Eye in the Sky — VIP Ledger" };

export default function CasinoLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col text-amber-50" style={{ background: "radial-gradient(120% 80% at 50% -10%, #2a1505, #0a0805)" }}>
      <header className="relative z-10 border-b border-amber-500/20">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Link href="/casino" className="flex items-center gap-2">
            <span className="font-serif text-xl tracking-tight text-amber-200">⬤ Eye <span className="italic text-amber-400">in the</span> Sky</span>
            <span className="hidden font-mono text-[10px] uppercase tracking-[0.3em] text-amber-700 sm:inline">vip ledger</span>
          </Link>
          <nav className="flex items-center gap-5 font-mono text-[11px] uppercase tracking-wider text-amber-600">
            <Link href="/casino" className="hover:text-amber-300">The Pit</Link>
            <Link href="/casino/ledger" className="hover:text-amber-300">Ledger</Link>
            <Link href="/" className="text-amber-800 hover:text-amber-200">exit</Link>
          </nav>
        </div>
      </header>
      <main className="relative z-10 flex-1">{children}</main>
      <footer className="relative z-10 border-t border-amber-500/20 px-6 py-6 font-mono text-[11px] text-amber-800">
        The house always watches. Synthetic data. ·{" "}
        <Link href="/" className="text-amber-500 hover:underline">← greynet</Link>
      </footer>
    </div>
  );
}
