import Link from "next/link";
import { cookies, headers } from "next/headers";
import { verifySessionCookie } from "@/lib/tokens";
import { teamFromToken, recordFirstSeen } from "@/lib/server/teams";
import { recordHit } from "@/lib/server/stealth";
import { getPublicPage } from "@/lib/server/answer-keys/megacorp";
import { checkRegionGeoFromHeaders, isRegionRestricted } from "@/lib/geo";
import { REGIONS } from "@/lib/megacorp";

export const dynamic = "force-dynamic";

export default async function CareersPage({
  searchParams,
}: {
  searchParams: Promise<{ region?: string; page?: string }>;
}) {
  const { region: regionParam, page: pageParam } = await searchParams;
  const region = regionParam ?? null;
  const page = Number(pageParam ?? "1") || 1;

  const cookieStore = await cookies();
  const hdrs = await headers();

  if (!(await verifySessionCookie(cookieStore.get("og_session")?.value, "megacorp"))) {
    return <SessionLocked />;
  }

  const team = await teamFromToken(cookieStore.get("og_team")?.value ?? null);
  if (team) {
    await recordFirstSeen("megacorp", team.teamId);
    await recordHit("megacorp", team.teamId);
  }

  if (region && isRegionRestricted(region)) {
    const geo = checkRegionGeoFromHeaders(hdrs, region);
    if (!geo.allowed) {
      return <RegionLocked country={geo.country} allowed={geo.allowedCountries} />;
    }
  }

  const data = getPublicPage(region, page);
  const regionName = region ? REGIONS.find((r) => r.id === region)?.name : "All regions";

  return (
    <div className="mx-auto max-w-5xl px-6 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-omni-teal">
            Open Requisitions Register
          </p>
          <h1 className="mt-2 font-serif text-4xl font-light text-omni-ink">{regionName}</h1>
          <p className="mt-1 font-mono text-[11px] text-omni-muted">
            {data.total} postings · page {data.page} of {data.totalPages}
          </p>
        </div>
        {team && (
          <span className="border border-omni-teal/40 bg-omni-teal/5 px-3 py-1.5 font-mono text-[11px] text-omni-teal">
            recording · {team.teamName}
          </span>
        )}
      </div>

      {/* Region filter */}
      <div className="mt-5 flex flex-wrap gap-2 font-mono text-[11px] uppercase tracking-wider">
        <RegionChip active={!region} href="/megacorp/careers" label="All" />
        {REGIONS.map((r) => (
          <RegionChip
            key={r.id}
            active={region === r.id}
            href={`/megacorp/careers?region=${r.id}`}
            label={r.name}
            locked={isRegionRestricted(r.id)}
          />
        ))}
      </div>

      {/* Listings — document rows */}
      <div className="mt-6 border border-rule bg-white/50">
        {data.items.map((job, i) => (
          <Link
            key={job.uuid}
            href={`/megacorp/careers/${job.uuid}`}
            className={`group flex items-center justify-between gap-4 px-5 py-4 transition hover:bg-omni-teal/5 ${
              i !== 0 ? "border-t border-rule" : ""
            }`}
          >
            <div className="min-w-0">
              <p className="truncate font-serif text-lg text-omni-ink group-hover:text-omni-teal">
                {job.title}
              </p>
              <p className="mt-0.5 font-mono text-[11px] uppercase tracking-wider text-omni-muted">
                {job.department} · {job.level} · {job.location} ·{" "}
                {REGIONS.find((r) => r.id === job.region)?.name}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <span className="font-mono text-[11px] text-omni-muted">{job.postedAt}</span>
              <span className="block font-mono text-[10px] text-omni-teal opacity-0 transition group-hover:opacity-100">
                view →
              </span>
            </div>
          </Link>
        ))}
      </div>

      {/* Pagination */}
      <div className="mt-6 flex items-center justify-between font-mono text-[11px] uppercase tracking-wider">
        <PageLink disabled={data.page <= 1} href={pageHref(region, data.page - 1)} label="← prev" />
        <span className="text-omni-muted">
          {String(data.page).padStart(2, "0")} / {String(data.totalPages).padStart(2, "0")}
        </span>
        <PageLink
          disabled={data.page >= data.totalPages}
          href={pageHref(region, data.page + 1)}
          label="next →"
        />
      </div>

      <p className="mt-10 border-t border-rule pt-4 font-mono text-[11px] leading-relaxed text-omni-muted">
        Notice: this register is rendered server-side. The same data is served as
        JSON from <code className="text-omni-teal">/api/megacorp/listings</code>.
      </p>
    </div>
  );
}

function pageHref(region: string | null, page: number): string {
  const p = new URLSearchParams();
  if (region) p.set("region", region);
  p.set("page", String(page));
  return `/megacorp/careers?${p.toString()}`;
}

function RegionChip({
  active,
  href,
  label,
  locked,
}: {
  active: boolean;
  href: string;
  label: string;
  locked?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`border px-3 py-1.5 transition ${
        active
          ? "border-omni-ink bg-omni-ink text-paper"
          : "border-rule bg-white/40 text-omni-muted hover:border-omni-teal hover:text-omni-teal"
      }`}
    >
      {locked && <span title="Region-restricted">🔒 </span>}
      {label}
    </Link>
  );
}

function PageLink({ disabled, href, label }: { disabled: boolean; href: string; label: string }) {
  if (disabled) {
    return <span className="border border-rule px-4 py-2 text-rule">{label}</span>;
  }
  return (
    <Link
      href={href}
      className="border border-rule px-4 py-2 text-omni-ink transition hover:border-omni-teal hover:text-omni-teal"
    >
      {label}
    </Link>
  );
}

function SessionLocked() {
  return (
    <Notice
      code="403"
      title="HR Firewall"
      tone="amber"
      body={
        <>
          Not signed in. The careers register requires an authenticated candidate
          account. Register → verify your email → sign in at the{" "}
          <Link href="/megacorp" className="text-omni-teal underline">
            OmniCorp landing page
          </Link>{" "}
          (<code>/api/megacorp/account/register</code> → <code>verify</code> → <code>login</code>),
          then carry the <code>og_session</code> cookie.
        </>
      }
    />
  );
}

function RegionLocked({ country, allowed }: { country: string | null; allowed: string[] }) {
  return (
    <Notice
      code="451"
      title="Unavailable In Your Region"
      tone="red"
      body={
        <>
          These postings are restricted to authorized personnel in{" "}
          <strong>{allowed.join(", ")}</strong>. Your request appears to originate
          from <strong>{country ?? "an unknown location"}</strong>. Route through an
          allowed-country proxy or VPN to view this region.
        </>
      }
    />
  );
}

function Notice({
  code,
  title,
  body,
  tone,
}: {
  code: string;
  title: string;
  body: React.ReactNode;
  tone: "amber" | "red";
}) {
  const c =
    tone === "red"
      ? "border-red-300 bg-red-50 text-red-900"
      : "border-omni-teal/40 bg-omni-teal/5 text-omni-ink";
  return (
    <div className="mx-auto max-w-xl px-6 py-24">
      <div className={`border ${c} p-8`}>
        <p className="font-mono text-[11px] uppercase tracking-[0.3em] opacity-70">
          OmniCorp · Access Control
        </p>
        <h1 className="mt-2 font-serif text-3xl font-light">
          {code} · {title}
        </h1>
        <p className="mt-4 text-sm leading-relaxed [&_code]:rounded-sm [&_code]:bg-black/5 [&_code]:px-1 [&_code]:font-mono [&_code]:text-xs">
          {body}
        </p>
      </div>
    </div>
  );
}
