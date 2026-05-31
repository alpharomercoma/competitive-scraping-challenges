import Link from "next/link";
import { cookies } from "next/headers";
import { verifySessionCookie } from "@/lib/tokens";
import { teamFromToken, recordFirstSeen } from "@/lib/server/teams";
import { recordHit } from "@/lib/server/stealth";
import { getRegistryPage } from "@/lib/server/answer-keys/syndicate";
import { FACTIONS } from "@/lib/syndicate";

export const dynamic = "force-dynamic";

export default async function RegistryPage({
  searchParams,
}: {
  searchParams: Promise<{ faction?: string; page?: string }>;
}) {
  const { faction: factionParam, page: pageParam } = await searchParams;
  const faction = factionParam ?? null;
  const page = Number(pageParam ?? "1") || 1;
  const cookieStore = await cookies();

  if (!(await verifySessionCookie(cookieStore.get("syn_clearance")?.value, "syn-clearance"))) {
    return (
      <div className="mx-auto max-w-xl px-6 py-24 text-center">
        <div className="border border-blood/40 bg-blood/5 p-8">
          <h1 className="font-elite text-3xl text-bone2">No Clearance</h1>
          <p className="mt-3 font-mono text-sm text-noir-muted">
            The registry is behavior-locked. Pass the{" "}
            <Link href="/syndicate" className="text-blood underline">authentication seal</Link>{" "}
            first to earn a clearance cookie.
          </p>
        </div>
      </div>
    );
  }

  const team = await teamFromToken(cookieStore.get("syn_team")?.value ?? null);
  if (team) {
    await recordFirstSeen("syndicate", team.teamId);
    await recordHit("syndicate", team.teamId);
  }

  const data = getRegistryPage(faction, page);

  return (
    <div className="mx-auto max-w-5xl px-6 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-noir-edge pb-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-blood-dim">
            registry · {faction ?? "all factions"}
          </p>
          <h1 className="mt-2 font-elite text-3xl text-bone2">Known Operators</h1>
          <p className="mt-1 font-mono text-[11px] text-noir-muted">
            {data.total} on file · page {data.page}/{data.totalPages} · inner circle withheld
          </p>
        </div>
        {team && (
          <span className="border border-blood/30 bg-blood/5 px-3 py-1.5 font-mono text-[11px] text-blood">
            tracking · {team.teamName}
          </span>
        )}
      </div>

      <div className="mt-5 flex flex-wrap gap-2 font-mono text-[11px] uppercase tracking-wider">
        <Chip active={!faction} href="/syndicate/registry" label="All" />
        {FACTIONS.map((f) => (
          <Chip key={f} active={faction === f} href={`/syndicate/registry?faction=${encodeURIComponent(f)}`} label={f} />
        ))}
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {data.items.map((m) => (
          <Link
            key={m.uuid}
            href={`/syndicate/registry/${m.uuid}`}
            className="group border border-noir-edge bg-noir-panel/50 p-4 transition hover:border-blood/50"
          >
            <div className="flex items-center justify-between">
              <span className="font-elite text-lg text-bone2 group-hover:text-blood">{m.codename}</span>
              <span className="font-mono text-[10px] uppercase tracking-wider text-noir-muted">{m.rank}</span>
            </div>
            <p className="mt-1 font-mono text-[11px] text-noir-muted">
              {m.faction} · {m.territory} · {m.status} · joined {m.joinedAt}
            </p>
            <p className="mt-2 font-mono text-[10px] text-blood-dim opacity-0 transition group-hover:opacity-100">
              open dossier →
            </p>
          </Link>
        ))}
      </div>

      <div className="mt-6 flex items-center justify-between font-mono text-[11px] uppercase tracking-wider">
        <PageLink disabled={data.page <= 1} href={href(faction, data.page - 1)} label="← prev" />
        <span className="text-noir-muted">{data.page} / {data.totalPages}</span>
        <PageLink disabled={data.page >= data.totalPages} href={href(faction, data.page + 1)} label="next →" />
      </div>

      <Link
        href="/syndicate/inner-circle"
        className="mt-10 block border border-dashed border-blood/40 bg-blood/5 p-5 text-center font-mono text-sm text-blood transition hover:bg-blood/10"
      >
        ⌁ The inner circle is voice-locked. Solve your intercept to reach them →
      </Link>

      <p className="mt-8 font-mono text-[11px] text-noir-muted/70">
        Operators&apos; real names &amp; bounties are sealed in scanned dossiers (OCR).
        The same registry is served as JSON from <code className="text-blood-dim">/api/syndicate/registry</code>.
      </p>
    </div>
  );
}

function href(faction: string | null, page: number): string {
  const p = new URLSearchParams();
  if (faction) p.set("faction", faction);
  p.set("page", String(page));
  return `/syndicate/registry?${p.toString()}`;
}

function Chip({ active, href, label }: { active: boolean; href: string; label: string }) {
  return (
    <Link
      href={href}
      className={`border px-3 py-1.5 transition ${
        active ? "border-blood bg-blood text-noir" : "border-noir-edge bg-noir-panel/40 text-noir-muted hover:border-blood/50 hover:text-blood"
      }`}
    >
      {label}
    </Link>
  );
}

function PageLink({ disabled, href, label }: { disabled: boolean; href: string; label: string }) {
  if (disabled) return <span className="border border-noir-edge px-4 py-2 text-noir-edge">{label}</span>;
  return (
    <Link href={href} className="border border-noir-edge px-4 py-2 text-bone2 transition hover:border-blood hover:text-blood">
      {label}
    </Link>
  );
}
