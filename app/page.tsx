import AppShell from "@/components/AppShell";
import NavCard from "@/components/NavCard";
import {
  IconPipeline,
  IconPromo,
  IconQuote,
  IconSettings,
  IconSmartPromo,
} from "@/components/NavIcons";
import { activeLaunchEvent } from "@/config/launch";
import { PROMOS } from "@/data/promos";
import HomePayStrip from "@/app/HomePayStrip";
import LaunchBanner from "@/app/launch/LaunchBanner";
import { currentRep } from "@/lib/auth/server";
import { listQuotes } from "@/lib/quotes/store";
import { supabaseStatus } from "@/lib/supabase/config";

function endingSoonCount(today: string): number {
  return PROMOS.filter((p) => {
    const started = !p.effectiveFrom || p.effectiveFrom <= today;
    const notEnded = !p.effectiveThrough || p.effectiveThrough >= today;
    return started && notEnded && (p.endingSoon || p.effectiveThrough);
  }).length;
}

export default async function HomePage() {
  const rep = await currentRep();
  const today = new Date().toISOString().slice(0, 10);
  const ending = endingSoonCount(today);
  const launch = activeLaunchEvent(today);
  const configured = supabaseStatus().kind === "ready";
  const result = configured && rep ? await listQuotes(rep.id) : null;
  const quotes = result?.ok ? result.data : [];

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
        </div>
      </section>

      {launch && rep ? (
        <div className="mb-6">
          <LaunchBanner quotes={quotes} repId={rep.id} asOf={today} />
        </div>
      ) : null}

      <div className="grid gap-3">
        <NavCard
          href="/quote"
          title="Start a quote"
          icon={<IconQuote />}
          primary
        />
        <NavCard
          href="/smart-promo"
          title="Smart Promo Quote"
          detail="Best pitches by scenario — study what wins."
          icon={<IconSmartPromo />}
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

      <div className="mt-8 grid gap-3">
        {rep ? <HomePayStrip quotes={quotes} repId={rep.id} /> : null}
        <h2 className="mb-0 mt-5 text-xs font-medium uppercase tracking-wider text-muted">
          Your pipeline
        </h2>
        <NavCard
          href="/month"
          title="My month"
          detail="Hourly vs commission take-home, plus your quote pipeline."
          icon={<IconPipeline />}
          primary
        />
      </div>
    </AppShell>
  );
}
