import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { verifySessionCookie, scrapeNonce } from "@/lib/tokens";
import { teamFromToken, recordFirstSeen } from "@/lib/server/teams";
import { recordHit } from "@/lib/server/stealth";
import { getMember } from "@/lib/server/answer-keys/syndicate";
import { dossierPath, isInnerCircle, toPublicMember } from "@/lib/syndicate";

export const dynamic = "force-dynamic";

export default async function MemberDossier({ params }: { params: Promise<{ uuid: string }> }) {
  const { uuid } = await params;
  const cookieStore = await cookies();

  if (!(await verifySessionCookie(cookieStore.get("syn_clearance")?.value, "syn-clearance"))) {
    return (
      <div className="mx-auto max-w-xl px-6 py-24 text-center">
        <div className="border border-blood/40 bg-blood/5 p-8">
          <h1 className="font-elite text-3xl text-bone2">No Clearance</h1>
          <p className="mt-3 font-mono text-sm text-noir-muted">
            Pass the seal at <Link href="/syndicate" className="text-blood underline">/syndicate</Link> first.
          </p>
        </div>
      </div>
    );
  }

  const member = getMember(uuid);
  if (!member) notFound();
  // Inner-circle dossiers are reached via the voice-locked route, not here.
  if (isInnerCircle(member)) {
    return (
      <div className="mx-auto max-w-xl px-6 py-24 text-center">
        <div className="border border-blood/40 bg-blood/5 p-8">
          <h1 className="font-elite text-3xl text-bone2">Sealed</h1>
          <p className="mt-3 font-mono text-sm text-noir-muted">
            This operator is inner circle. Their file is voice-locked — solve your
            intercept at <Link href="/syndicate/inner-circle" className="text-blood underline">/syndicate/inner-circle</Link>.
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

  const pub = toPublicMember(member);
  const nonce = team ? scrapeNonce("syndicate", team.teamId) : null;

  return (
    <div className="mx-auto max-w-3xl px-6 py-12">
      <Link href="/syndicate/registry" className="font-mono text-[11px] uppercase tracking-wider text-blood hover:underline">
        ← registry
      </Link>

      <div className="mt-5 border-b border-noir-edge pb-5">
        <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-blood-dim">
          operator file · {pub.faction}
        </p>
        <h1 className="mt-2 font-elite text-4xl text-bone2">{pub.codename}</h1>
      </div>

      <dl className="mt-6 grid grid-cols-2 gap-x-10 gap-y-4 border border-noir-edge bg-noir-panel/50 p-6 sm:grid-cols-3">
        <F label="Rank" v={pub.rank} />
        <F label="Faction" v={pub.faction} />
        <F label="Territory" v={pub.territory} />
        <F label="Status" v={pub.status} />
        <F label="Joined" v={pub.joinedAt} />
        <F label="File ID" v={pub.uuid} mono />
      </dl>

      <section className="mt-6 border border-noir-edge bg-noir-panel/50 p-6">
        <div className="flex items-baseline justify-between">
          <h2 className="font-elite text-xl text-bone2">Sealed dossier</h2>
          <span className="font-mono text-[10px] uppercase tracking-wider text-noir-muted">scanned · OCR</span>
        </div>
        <p className="mt-1 font-mono text-[11px] text-noir-muted">
          Registered name &amp; standing bounty are sealed inside a scanned case file
          (image-only PDF). Run OCR to extract them.
        </p>
        <a
          href={dossierPath(member.uuid)}
          target="_blank"
          className="mt-4 inline-block border border-blood/50 bg-blood/10 px-4 py-2 font-mono text-xs uppercase tracking-wider text-blood transition hover:bg-blood hover:text-noir"
        >
          ⤓ open dossier .pdf
        </a>
      </section>

      <section className="mt-6 border border-dashed border-blood/40 bg-blood/5 p-6">
        <h2 className="font-mono text-[11px] uppercase tracking-[0.2em] text-blood">
          your submission token
        </h2>
        {nonce ? (
          <code className="mt-3 block break-all border border-noir-edge bg-noir px-3 py-2 font-mono text-sm text-blood">
            {nonce}
          </code>
        ) : (
          <p className="mt-2 font-mono text-sm text-noir-muted">
            Provide your team token at the <Link href="/syndicate" className="text-blood underline">seal</Link> to reveal it.
          </p>
        )}
      </section>
    </div>
  );
}

function F({ label, v, mono }: { label: string; v: string; mono?: boolean }) {
  return (
    <div>
      <dt className="font-mono text-[10px] uppercase tracking-wider text-noir-muted">{label}</dt>
      <dd className={`mt-1 text-bone2 ${mono ? "break-all font-mono text-xs" : "font-mono text-sm"}`}>{v}</dd>
    </div>
  );
}
