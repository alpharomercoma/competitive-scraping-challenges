import Link from "next/link";
import { cookies, headers } from "next/headers";
import { notFound } from "next/navigation";
import { verifySessionCookie, scrapeNonce } from "@/lib/tokens";
import { teamFromToken, recordFirstSeen } from "@/lib/server/teams";
import { recordHit } from "@/lib/server/stealth";
import { getListing } from "@/lib/server/answer-keys/megacorp";
import { checkRegionGeoFromHeaders, isRegionRestricted } from "@/lib/geo";
import { REGIONS, salaryImagePath, toPublic } from "@/lib/megacorp";

export const dynamic = "force-dynamic";

export default async function JobDetail({ params }: { params: Promise<{ uuid: string }> }) {
  const { uuid } = await params;
  const cookieStore = await cookies();
  const hdrs = await headers();

  if (!(await verifySessionCookie(cookieStore.get("og_session")?.value, "megacorp"))) {
    return <MiniNotice code="403" title="HR Firewall" body="Establish a session at the OmniCorp landing page first." />;
  }

  const listing = getListing(uuid);
  if (!listing) notFound();

  if (isRegionRestricted(listing.region)) {
    const geo = checkRegionGeoFromHeaders(hdrs, listing.region);
    if (!geo.allowed) {
      return (
        <MiniNotice
          code="451"
          title="Region Restricted"
          body={`This requisition is restricted to ${geo.allowedCountries.join(", ")}. Proxy in from an allowed country to view it.`}
        />
      );
    }
  }

  const team = await teamFromToken(cookieStore.get("og_team")?.value ?? null);
  if (team) {
    await recordFirstSeen("megacorp", team.teamId);
    await recordHit("megacorp", team.teamId);
  }

  const pub = toPublic(listing);
  const regionName = REGIONS.find((r) => r.id === listing.region)?.name;
  const nonce = team ? scrapeNonce("megacorp", team.teamId) : null;

  return (
    <div className="mx-auto max-w-3xl px-6 py-12">
      <Link
        href="/megacorp/careers"
        className="font-mono text-[11px] uppercase tracking-wider text-omni-teal hover:underline"
      >
        ← all requisitions
      </Link>

      <div className="mt-5 border-b border-rule pb-5">
        <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-omni-teal">
          Requisition · {regionName}
        </p>
        <h1 className="mt-2 font-serif text-4xl font-light leading-tight text-omni-ink">
          {pub.title}
        </h1>
        <p className="mt-2 text-[15px] italic text-omni-muted">“{listing.summary}”</p>
      </div>

      <dl className="mt-6 grid grid-cols-2 gap-x-10 gap-y-4 border border-rule bg-white/50 p-6 sm:grid-cols-3">
        <Field label="Department" value={pub.department} />
        <Field label="Level" value={pub.level} />
        <Field label="Employment" value={pub.employmentType} />
        <Field label="Region" value={regionName ?? pub.region} />
        <Field label="Location" value={pub.location} />
        <Field label="Posted" value={pub.postedAt} />
        <Field label="Requisition ID" value={pub.uuid} mono />
      </dl>

      {/* OCR-only compensation disclosure */}
      <section className="mt-6 border border-rule bg-white/50 p-6">
        <div className="flex items-baseline justify-between">
          <h2 className="font-serif text-xl text-omni-ink">Compensation &amp; recruiter</h2>
          <span className="font-mono text-[10px] uppercase tracking-wider text-omni-muted">
            disclosure · image
          </span>
        </div>
        <p className="mb-4 mt-1 font-mono text-[11px] text-omni-muted">
          To deter automated salary aggregation, this disclosure is published as a
          rasterized image.
        </p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={salaryImagePath(listing.uuid)}
          alt="Compensation band and recruiter email"
          width={460}
          height={150}
          className="border border-rule"
        />
      </section>

      {/* Per-team reference (scrape nonce) */}
      <section className="mt-6 border border-dashed border-omni-teal/50 bg-omni-teal/5 p-6">
        <h2 className="font-mono text-[11px] uppercase tracking-[0.2em] text-omni-teal">
          Applicant reference · submission token
        </h2>
        {nonce ? (
          <>
            <p className="mt-2 text-sm text-omni-ink">
              Include this <code className="rounded-sm bg-black/5 px-1 font-mono text-xs">scrapeToken</code>{" "}
              with your submission. It is unique to your team — references cannot be shared.
            </p>
            <code className="mt-3 block break-all border border-rule bg-white px-3 py-2 font-mono text-sm text-omni-teal">
              {nonce}
            </code>
          </>
        ) : (
          <p className="mt-2 text-sm text-omni-ink">
            Activate your team token on the{" "}
            <Link href="/megacorp" className="text-omni-teal underline">
              landing page
            </Link>{" "}
            to reveal your per-team reference here.
          </p>
        )}
      </section>
    </div>
  );
}

function Field({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <dt className="font-mono text-[10px] uppercase tracking-wider text-omni-muted">{label}</dt>
      <dd className={`mt-1 text-omni-ink ${mono ? "break-all font-mono text-xs" : "text-[15px]"}`}>
        {value}
      </dd>
    </div>
  );
}

function MiniNotice({ code, title, body }: { code: string; title: string; body: string }) {
  return (
    <div className="mx-auto max-w-xl px-6 py-24">
      <div className="border border-omni-teal/40 bg-omni-teal/5 p-8">
        <h1 className="font-serif text-3xl font-light text-omni-ink">
          {code} · {title}
        </h1>
        <p className="mt-3 text-sm text-omni-muted">{body}</p>
      </div>
    </div>
  );
}
