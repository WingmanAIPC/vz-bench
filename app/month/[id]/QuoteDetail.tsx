"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { COMP_RATES_CONFIRMED, UNIT_LABELS, takeHome } from "@/config/comp";
import { money } from "@/lib/quote/math";
import {
  OUTCOME_LABELS,
  QUOTE_OUTCOMES,
  type QuoteOutcome,
} from "@/lib/quotes/outcome";
import type { SavedQuote } from "@/lib/quotes/store";
import { estimateUnits, quotePreTax } from "@/lib/quotes/units";
import { useSettings } from "@/lib/settings";
import { OutcomeBadge } from "../MonthView";

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function phoneHref(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return digits.length === 10 ? `tel:+1${digits}` : `tel:${digits}`;
}

export default function QuoteDetail({
  quote: initial,
}: {
  quote: SavedQuote;
}) {
  const router = useRouter();
  const { settings } = useSettings();
  const [quote, setQuote] = useState(initial);
  const [phone, setPhone] = useState(initial.phone ?? "");
  const [followUpAt, setFollowUpAt] = useState(initial.followUpAt ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const units = estimateUnits(quote.state);
  const preTax = quotePreTax(quote);
  const takeHomeEst = takeHome(preTax, settings.withholdingRate);
  const counted = quote.outcome === "fulfilled";

  const patch = async (body: Record<string, unknown>) => {
    setSaving(true);
    setError(null);
    try {
      const response = await fetch(`/api/quotes/${quote.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        setError(payload.error ?? "Could not update.");
        return;
      }
      const payload = await response.json();
      setQuote(payload.quote);
      router.refresh();
    } catch {
      setError("No connection.");
    } finally {
      setSaving(false);
    }
  };

  const setOutcome = (outcome: QuoteOutcome) => {
    void patch({ outcome });
  };

  const saveContact = () => {
    void patch({
      phone: phone.trim() || null,
      followUpAt: followUpAt || null,
    });
  };

  const removeQuote = async () => {
    const label = quote.customerLabel ?? "this quote";
    if (!window.confirm(`Remove ${label} from your list?`)) return;

    setSaving(true);
    setError(null);
    try {
      const response = await fetch(`/api/quotes/${quote.id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        setError(payload.error ?? "Could not remove that quote.");
        return;
      }
      router.push("/month");
      router.refresh();
    } catch {
      setError("No connection.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-5">
      <div className="overflow-hidden rounded-2xl border border-accent/25 bg-surface">
        <div className="border-b border-border bg-[radial-gradient(ellipse_at_top_right,_rgba(238,0,0,0.16),_transparent_55%)] px-5 py-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-muted">
                Frozen quote · {formatDate(quote.createdAt)}
              </p>
              <p className="mt-1 text-3xl font-semibold tabular-nums tracking-tight">
                {money(quote.snapshot.monthlyTotal)}
                <span className="text-base font-normal text-muted">/mo</span>
              </p>
              {quote.snapshot.savingsMonthly > 0 && (
                <p className="mt-1 text-sm text-good">
                  Saving {money(quote.snapshot.savingsMonthly)}/mo
                </p>
              )}
            </div>
            <OutcomeBadge
              outcome={quote.outcome}
              tone={
                quote.outcome === "fulfilled"
                  ? "good"
                  : quote.outcome === "never_came_back" ||
                      quote.outcome === "lost"
                    ? "warn"
                    : quote.outcome === "pending"
                      ? "muted"
                      : "accent"
              }
            />
          </div>
        </div>
        <div className="grid gap-0 px-5 py-1 text-sm">
          <ReceiptRow label="Plan" value={quote.snapshot.planLabel} />
          <ReceiptRow label="Lines" value={String(quote.snapshot.lines)} />
          {quote.snapshot.deviceNames.length > 0 && (
            <ReceiptRow
              label="Devices"
              value={quote.snapshot.deviceNames.join(", ")}
            />
          )}
          <ReceiptRow
            label="First bill"
            value={`${money(quote.snapshot.firstBillLow)}–${money(quote.snapshot.firstBillHigh)}`}
          />
          {quote.snapshot.promoTotal > 0 && (
            <ReceiptRow
              label="Promotions"
              value={money(quote.snapshot.promoTotal)}
              emphasize
            />
          )}
          {quote.snapshot.savingsAnnual > 0 && (
            <ReceiptRow
              label="Annual savings"
              value={money(quote.snapshot.savingsAnnual)}
            />
          )}
        </div>
      </div>

      <section>
        <h2 className="mb-2 text-xs font-medium uppercase tracking-wider text-muted">
          How did it go?
        </h2>
        <p className="mb-3 text-sm leading-relaxed text-muted">
          Track the interaction for commission and follow-up. Only fulfilled
          quotes count toward your month.
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          {QUOTE_OUTCOMES.filter((o) => o !== "pending").map((outcome) => (
            <button
              key={outcome}
              type="button"
              disabled={saving}
              onClick={() => setOutcome(outcome)}
              className={`rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors disabled:opacity-50 ${
                quote.outcome === outcome
                  ? "border-good/50 bg-good/10 text-good"
                  : "border-border bg-surface hover:bg-surface-2"
              }`}
            >
              {OUTCOME_LABELS[outcome]}
            </button>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-surface p-5">
        <h2 className="mb-3 text-xs font-medium uppercase tracking-wider text-muted">
          Follow-up
        </h2>
        <div className="grid gap-3">
          <label className="grid gap-1.5">
            <span className="text-sm text-muted">Phone</span>
            <div className="flex gap-2">
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="(555) 555-5555"
                maxLength={30}
                className="min-w-0 flex-1 rounded-lg bg-surface-2 px-3 py-2.5 text-base outline-none placeholder:text-muted/60"
              />
              {phone.trim() && (
                <a
                  href={phoneHref(phone)}
                  className="shrink-0 rounded-lg border border-border px-4 py-2.5 text-sm font-medium transition-colors hover:bg-surface-2"
                >
                  Call
                </a>
              )}
            </div>
          </label>
          <label className="grid gap-1.5">
            <span className="text-sm text-muted">Follow up on</span>
            <input
              type="date"
              value={followUpAt}
              onChange={(e) => setFollowUpAt(e.target.value)}
              className="rounded-lg bg-surface-2 px-3 py-2.5 text-base outline-none"
            />
          </label>
          <button
            type="button"
            onClick={saveContact}
            disabled={saving}
            className="rounded-lg border border-border py-2.5 text-sm font-medium disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save contact info"}
          </button>
        </div>
      </section>

      {units.lines.length > 0 && (
        <section className="rounded-2xl border border-border bg-surface p-5">
          <h2 className="mb-3 text-xs font-medium uppercase tracking-wider text-muted">
            Estimated commission
          </h2>
          {!COMP_RATES_CONFIRMED && (
            <p className="mb-3 text-sm text-warn">
              Rates are unconfirmed — treat these as rough.
            </p>
          )}
          <ul className="grid gap-2">
            {units.lines.map((line) => (
              <li
                key={line.type}
                className="flex justify-between gap-3 text-sm"
              >
                <span className="text-muted">
                  {line.count}× {UNIT_LABELS[line.type]}
                </span>
                <span className="tabular-nums">{money(line.preTax)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex justify-between border-t border-border pt-3 font-semibold">
            <span>{counted ? "Take-home est." : "If fulfilled"}</span>
            <span className="tabular-nums text-good">{money(takeHomeEst)}</span>
          </div>
          {!counted && preTax > 0 && (
            <p className="mt-1 text-right text-xs text-muted">
              {money(preTax)} pre-tax · mark fulfilled to count it
            </p>
          )}
        </section>
      )}

      <button
        type="button"
        onClick={() => void removeQuote()}
        disabled={saving}
        className="rounded-xl border border-accent/30 py-3.5 text-sm font-medium text-accent transition-colors hover:bg-accent-soft/40 disabled:opacity-50"
      >
        Remove quote
      </button>

      {error && (
        <p className="text-sm text-warn" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function ReceiptRow({
  label,
  value,
  emphasize,
}: {
  label: string;
  value: string;
  emphasize?: boolean;
}) {
  return (
    <div className="flex justify-between gap-3 border-b border-border/70 py-3 last:border-0">
      <span className="text-muted">{label}</span>
      <span
        className={`max-w-[60%] text-right tabular-nums ${
          emphasize ? "font-medium text-good" : ""
        }`}
      >
        {value}
      </span>
    </div>
  );
}
