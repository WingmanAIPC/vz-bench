"use client";

import Link from "next/link";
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
        <section className="rounded-2xl border border-warn/30 bg-warn/5 p-4">
          <p className="text-sm font-medium text-warn">
            {followUpsDue.length} follow-up{followUpsDue.length > 1 ? "s" : ""}{" "}
            due
          </p>
          <ul className="mt-2 grid gap-1">
            {followUpsDue.slice(0, 3).map((q) => (
              <li key={q.id}>
                <Link
                  href={`/month/${q.id}`}
                  className="text-sm text-foreground underline-offset-2 hover:underline"
                >
                  {q.customerLabel ?? "Unnamed"} — due{" "}
                  {formatDate(q.followUpAt!)}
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
          <p className="text-sm leading-relaxed text-muted">
            No completed quotes yet. Finish a quote and tap Complete quote on
            the results screen.
          </p>
        ) : (
          <ul className="grid gap-2">
            {quotes.map((quote) => (
              <QuoteRow key={quote.id} quote={quote} today={today} />
            ))}
          </ul>
        )}
      </section>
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
        className="block rounded-2xl border border-border bg-surface p-4 transition-colors hover:bg-surface-2"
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
              <span className="rounded-full bg-warn/15 px-2 py-0.5 text-xs font-medium text-warn">
                Follow up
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
