import AppShell from "@/components/AppShell";
import NavCard from "@/components/NavCard";
import {
  IconPipeline,
  IconPromo,
  IconQuote,
  IconSettings,
} from "@/components/NavIcons";
import { PROMOS } from "@/data/promos";
import { currentRep } from "@/lib/auth/server";

function endingSoonCount(): number {
  const today = new Date().toISOString().slice(0, 10);
  return PROMOS.filter(
    (p) =>
      (p.endingSoon || p.effectiveThrough) &&
      (!p.effectiveThrough || p.effectiveThrough >= today),
  ).length;
}

export default async function HomePage() {
  const rep = await currentRep();
  const ending = endingSoonCount();

  return (
    <AppShell title={rep ? `Hey, ${rep.name}` : "Verizon Bench"}>
      <section className="relative mb-6 overflow-hidden rounded-2xl border border-accent/25 bg-surface">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(238,0,0,0.28),_transparent_55%),radial-gradient(ellipse_at_bottom_left,_rgba(238,0,0,0.12),_transparent_50%)]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:linear-gradient(rgba(255,255,255,0.5)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.5)_1px,transparent_1px)] [background-size:22px_22px]"
        />
        <div className="relative px-5 py-6">
          <p className="text-xs font-medium uppercase tracking-wider text-accent">
            Verizon Bench
          </p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight">
            Quote what they actually qualify for
          </h2>
          <p className="mt-1.5 max-w-md text-sm leading-relaxed text-muted">
            Six questions. Eligible promos only. Built for a phone in your pocket.
          </p>
        </div>
      </section>

      <div className="grid gap-3">
        <NavCard
          href="/quote"
          title="Start a quote"
          detail="Six questions. Only the promos that actually apply."
          icon={<IconQuote />}
          primary
        />
        <NavCard
          href="/promos"
          title="Promos"
          detail="Browse by channel, grouped by what they attach to."
          icon={<IconPromo />}
          badge={ending ? `${ending} ending soon` : undefined}
          badgeTone="warn"
        />
        <NavCard
          href="/settings"
          title="Settings"
          detail="Fees, withholding, and prices the promo guide does not carry."
          icon={<IconSettings />}
        />
      </div>

      <div className="mt-8">
        <h2 className="mb-3 text-xs font-medium uppercase tracking-wider text-muted">
          Your pipeline
        </h2>
        <div className="grid gap-3">
          <NavCard
            href="/month"
            title="My month"
            detail="Completed quotes, interaction tracking, estimated take-home."
            icon={<IconPipeline />}
            primary
          />
        </div>
      </div>
    </AppShell>
  );
}
