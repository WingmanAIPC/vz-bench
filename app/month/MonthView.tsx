"use client";

import Link from "next/link";
import { IconQuote } from "@/components/NavIcons";
import { COMP_RATES_CONFIRMED } from "@/config/comp";
import { money } from "@/lib/quote/math";
import {
  OUTCOME_SHORT,
  type QuoteOutcome,
  outcomeTone,
} from "@/lib/quotes/outcome";
import type { SavedQuote } from "@/lib/quotes/store";
import {
  isInMonth,
  monthKey,
  quotePreTax,
  quoteTakeHome,
} from "@/lib/quotes/units";
import { useSettings } from "@/lib/settings";

function formatDate(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function followUpDue(quote: SavedQuote, today: string): boolean {
  if (!quote.followUpAt) return false;
  return quote.followUpAt <= today;
}

export default function MonthView({
  quotes,
  configured,
}: {
  quotes: SavedQuote[];
  configured: boolean;
}) {
  const { settings } = useSettings();
  const today = new Date().toISOString().slice(0, 10);
  const thisMonth = monthKey(today);
  const monthQuotes = quotes.filter((q) => isInMonth(q.createdAt, thisMonth));
  const fulfilledThisMonth = monthQuotes.filter((q) => q.outcome === "fulfilled");
  const monthPreTax = fulfilledThisMonth.reduce(
    (sum, q) => sum + quotePreTax(q),
    0,
  );
  const monthTakeHome = fulfilledThisMonth.reduce(
    (sum, q) => sum + quoteTakeHome(q, settings.withholdingRate),
    0,
  );
  const followUpsDue = quotes.filter(
    (q) =>
      followUpDue(q, today) &&
      q.outcome !== "fulfilled" &&
      q.outcome !== "lost" &&
      q.outcome !== "never_came_back",
  );

  const sortedQuotes = [...quotes].sort((a, b) => {
    const aDue = followUpDue(a, today) ? 0 : 1;
    const bDue = followUpDue(b, today) ? 0 : 1;
    if (aDue !== bDue) return aDue - bDue;
    return Date.parse(b.createdAt) - Date.parse(a.createdAt);
  });

  if (!configured) {
    return (
      <p className="text-sm leading-relaxed text-muted">
        Quotes are not connected yet. Complete a quote once Supabase is set up
        and it will show up here.
      </p>
    );
  }

  return (
    <div className="grid gap-6">
      <section className="grid gap-3 sm:grid-cols-3">
        <SummaryCard
          label="Quotes this month"
          value={String(monthQuotes.length)}
          detail={`${fulfilledThisMonth.length} fulfilled`}
        />
        <SummaryCard
          label="Est. comp (pre-tax)"
          value={money(monthPreTax)}
          detail={COMP_RATES_CONFIRMED ? "From fulfilled quotes" : "Rates unconfirmed"}
        />
        <SummaryCard
          label="Est. take-home"
          value={money(monthTakeHome)}
          detail={`At ${Math.round(settings.withholdingRate * 100)}% withholding`}
        />
      </section>

      {followUpsDue.length > 0 && (
        <section className="rounded-2xl border-2 border-warn/50 bg-warn/10 p-4 shadow-[0_0_0_1px_rgba(240,180,41,0.12)]">
          <p className="text-sm font-semibold text-warn">
            {followUpsDue.length} follow-up{followUpsDue.length > 1 ? "s" : ""}{" "}
            due
          </p>
          <ul className="mt-2 grid gap-1.5">
            {followUpsDue.slice(0, 5).map((q) => (
              <li key={q.id}>
                <Link
                  href={`/month/${q.id}`}
                  className="flex items-center justify-between gap-3 rounded-xl bg-background/40 px-3 py-2 text-sm transition-colors hover:bg-background/70"
                >
                  <span className="font-medium text-foreground">
                    {q.customerLabel ?? "Unnamed"}
                  </span>
                  <span className="shrink-0 text-warn">
                    due {formatDate(q.followUpAt!)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="mb-3 text-xs font-medium uppercase tracking-wider text-muted">
          Completed quotes
        </h2>
        {quotes.length === 0 ? (
          <EmptyPipeline />
        ) : (
          <ul className="grid gap-2">
            {sortedQuotes.map((quote) => (
              <QuoteRow key={quote.id} quote={quote} today={today} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function EmptyPipeline() {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-border bg-surface/60 px-6 py-10 text-center">
      <span className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-soft text-accent">
        <IconQuote className="h-7 w-7" />
      </span>
      <p className="font-semibold tracking-tight">No completed quotes yet</p>
      <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-muted">
        Finish a quote and tap Complete quote on the results screen. It will
        land here for follow-up and commission tracking.
      </p>
      <Link
        href="/quote"
        className="mt-5 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white"
      >
        Start a quote
      </Link>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-4">
      <p className="text-xs uppercase tracking-wider text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      <p className="mt-0.5 text-xs leading-relaxed text-muted">{detail}</p>
    </div>
  );
}

function QuoteRow({ quote, today }: { quote: SavedQuote; today: string }) {
  const due = followUpDue(quote, today);
  const tone = outcomeTone(quote.outcome);

  return (
    <li>
      <Link
        href={`/month/${quote.id}`}
        className={`block rounded-2xl border p-4 transition-colors hover:bg-surface-2 ${
          due
            ? "border-warn/40 bg-warn/5"
            : "border-border bg-surface"
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate font-semibold">
              {quote.customerLabel ?? "Unnamed quote"}
            </p>
            <p className="mt-0.5 text-sm text-muted">
              {formatDate(quote.createdAt)} · {quote.snapshot.planLabel} ·{" "}
              {money(quote.snapshot.monthlyTotal)}/mo
            </p>
            {quote.snapshot.deviceNames.length > 0 && (
              <p className="mt-0.5 truncate text-sm text-muted">
                {quote.snapshot.deviceNames.join(", ")}
              </p>
            )}
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <OutcomeBadge outcome={quote.outcome} tone={tone} />
            {due && (
              <span className="rounded-full bg-warn/20 px-2 py-0.5 text-xs font-semibold text-warn">
                Follow up due
              </span>
            )}
          </div>
        </div>
      </Link>
    </li>
  );
}

export function OutcomeBadge({
  outcome,
  tone,
}: {
  outcome: QuoteOutcome;
  tone: ReturnType<typeof outcomeTone>;
}) {
  const classes = {
    good: "bg-good/15 text-good",
    warn: "bg-warn/15 text-warn",
    accent: "bg-accent-soft text-accent",
    muted: "bg-surface-2 text-muted",
  }[tone];

  return (
    <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${classes}`}>
      {OUTCOME_SHORT[outcome]}
    </span>
  );
}
