import Link from "next/link";

export const metadata = { title: "Abyssal Salvage Registry" };

export default function SalvageLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col font-mono text-teal-50" style={{ background: "linear-gradient(180deg,#08191e,#040e12)" }}>
      <div className="pointer-events-none fixed inset-0 z-0 opacity-30" style={{ backgroundImage: "radial-gradient(60% 40% at 50% 0%, rgba(45,212,191,0.10), transparent 60%)" }} />
      <header className="relative z-10 border-b border-teal-900/60">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Link href="/salvage" className="flex items-center gap-2">
            <span className="text-lg font-bold tracking-tight text-teal-100">⌑ ABYSSAL<span className="text-teal-400">SALVAGE</span></span>
            <span className="hidden text-[10px] uppercase tracking-[0.3em] text-teal-600 sm:inline">archive // sonar</span>
          </Link>
          <nav className="flex items-center gap-5 text-[11px] uppercase tracking-wider text-teal-500">
            <Link href="/salvage" className="hover:text-teal-300">Registry</Link>
            <Link href="/" className="text-teal-700 hover:text-teal-200">exit</Link>
          </nav>
        </div>
      </header>
      <main className="relative z-10 flex-1">{children}</main>
      <footer className="relative z-10 border-t border-teal-900/60 px-6 py-6 text-[11px] text-teal-700">
        Abyssal Oceanographic Corp · low-bandwidth archive (throttled) · synthetic data ·{" "}
        <Link href="/" className="text-teal-400 hover:underline">← greynet</Link>
      </footer>
    </div>
  );
}
