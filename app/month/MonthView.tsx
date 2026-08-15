"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { IconQuote } from "@/components/NavIcons";
import WageCompSplit from "@/components/WageCompSplit";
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
  quotes: serverQuotes,
  configured,
  repId,
}: {
  quotes: SavedQuote[];
  configured: boolean;
  repId: string;
}) {
  const router = useRouter();
  const { settings } = useSettings();
  const [removedIds, setRemovedIds] = useState<Set<string>>(() => new Set());
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const quotes = serverQuotes.filter((q) => !removedIds.has(q.id));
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

  const removeQuote = async (id: string) => {
    if (deletingId) return;
    const label =
      quotes.find((q) => q.id === id)?.customerLabel ?? "this quote";
    if (!window.confirm(`Remove ${label} from your list?`)) return;

    setDeletingId(id);
    try {
      const response = await fetch(`/api/quotes/${id}`, { method: "DELETE" });
      if (!response.ok) return;
      setRemovedIds((current) => new Set(current).add(id));
      router.refresh();
    } finally {
      setDeletingId(null);
    }
  };

  if (!configured) {
    return (
      <div className="grid gap-6">
        <WageCompSplit repId={repId} commissionTakeHome={0} />
        <p className="text-sm leading-relaxed text-muted">
          Quotes are not connected yet. Complete a quote once Supabase is set up
          and it will show up here.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-6">
      <section className="grid gap-3 sm:grid-cols-2">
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
      </section>

      <WageCompSplit repId={repId} commissionTakeHome={monthTakeHome} />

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
              <QuoteRow
                key={quote.id}
                quote={quote}
                today={today}
                deleting={deletingId === quote.id}
                onDelete={() => void removeQuote(quote.id)}
              />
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

function QuoteRow({
  quote,
  today,
  deleting,
  onDelete,
}: {
  quote: SavedQuote;
  today: string;
  deleting: boolean;
  onDelete: () => void;
}) {
  const due = followUpDue(quote, today);
  const tone = outcomeTone(quote.outcome);

  return (
    <li
      className={`flex items-stretch gap-1 rounded-2xl border transition-colors ${
        due ? "border-warn/40 bg-warn/5" : "border-border bg-surface"
      }`}
    >
      <Link
        href={`/month/${quote.id}`}
        className="min-w-0 flex-1 p-4 transition-colors hover:bg-surface-2/60"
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
      <button
        type="button"
        aria-label={`Remove ${quote.customerLabel ?? "quote"}`}
        title="Remove quote"
        disabled={deleting}
        onClick={onDelete}
        className="shrink-0 self-stretch px-3 text-muted transition-colors hover:bg-accent-soft/40 hover:text-accent disabled:opacity-40"
      >
        <TrashIcon />
      </button>
    </li>
  );
}

function TrashIcon() {
  return (
    <svg
      className="h-4.5 w-4.5"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
      style={{ width: "1.125rem", height: "1.125rem" }}
    >
      <path
        d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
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
