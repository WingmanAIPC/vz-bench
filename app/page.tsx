import Link from "next/link";
import AppShell from "@/components/AppShell";
import { PROMOS } from "@/data/promos";
import { currentRep } from "@/lib/auth/server";

function endingSoonCount(): number {
  const today = new Date().toISOString().slice(0, 10);
  return PROMOS.filter(
    (p) => (p.endingSoon || p.effectiveThrough) && (!p.effectiveThrough || p.effectiveThrough >= today),
  ).length;
}

function needsReviewCount(): number {
  return PROMOS.filter((p) => !p.verified || p.valuesPending).length;
}

export default async function HomePage() {
  const rep = await currentRep();
  const ending = endingSoonCount();
  const review = needsReviewCount();

  return (
    <AppShell title={rep ? `Hey, ${rep.name}` : "Verizon Bench"}>
      <div className="grid gap-3">
        <Card
          href="/quote"
          title="Start a quote"
          detail="Six questions. Only the promos that actually apply."
          primary
        />
        <Card
          href="/promos"
          title="Promos"
          detail="Filtered by channel, grouped by what they attach to."
          badge={ending ? `${ending} ending soon` : undefined}
          badgeTone="warn"
        />
        <Card
          href="/settings"
          title="Settings"
          detail="Fill in the prices the promo guide does not carry."
          badge={review ? `${review} need review` : undefined}
        />
      </div>

      <div className="mt-8">
        <h2 className="mb-3 text-xs font-medium uppercase tracking-wider text-muted">
          Coming next
        </h2>
        <div className="grid gap-3">
          <Soon
            title="My month"
            detail="Units logged, estimated take-home, store board."
          />
          <Soon title="Follow-ups" detail="Pipeline sorted by due date." />
        </div>
      </div>
    </AppShell>
  );
}

function Card({
  href,
  title,
  detail,
  badge,
  badgeTone = "muted",
  primary,
}: {
  href: string;
  title: string;
  detail: string;
  badge?: string;
  badgeTone?: "muted" | "warn";
  primary?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`block rounded-2xl border p-5 transition-colors ${
        primary
          ? "border-accent/40 bg-accent-soft/40 hover:bg-accent-soft/60"
          : "border-border bg-surface hover:bg-surface-2"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-lg font-semibold tracking-tight">{title}</span>
        {badge && (
          <span
            className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${
              badgeTone === "warn"
                ? "bg-warn/15 text-warn"
                : "bg-surface-2 text-muted"
            }`}
          >
            {badge}
          </span>
        )}
      </div>
      <p className="mt-1.5 text-sm leading-relaxed text-muted">{detail}</p>
    </Link>
  );
}

function Soon({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-border p-5 opacity-50">
      <span className="text-lg font-semibold tracking-tight">{title}</span>
      <p className="mt-1.5 text-sm leading-relaxed text-muted">{detail}</p>
    </div>
  );
}
