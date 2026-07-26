"use client";

import { useState } from "react";
import { PLAN_LABELS } from "@/config/pricing";
import { getDevice } from "@/data/devices";
import type { EngineResult } from "@/lib/engine/types";
import type { QuoteMath } from "@/lib/quote/math";
import type { QuoteState } from "@/lib/quote/state";

type Phase =
  | { kind: "idle" }
  | { kind: "naming" }
  | { kind: "saving" }
  | { kind: "saved" }
  | { kind: "error"; message: string };

/**
 * Completes the quote against the signed-in rep.
 *
 * The headline numbers go up with the inputs, frozen. Promos turn over weekly,
 * so recomputing this quote in three weeks would quietly disagree with the
 * piece of paper the customer is holding.
 */
export default function SaveQuote({
  state,
  engine,
  math,
  asOf,
}: {
  state: QuoteState;
  engine: EngineResult;
  math: QuoteMath;
  asOf: string;
}) {
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [label, setLabel] = useState("");
  const [phone, setPhone] = useState("");

  const save = async () => {
    const trimmed = label.trim();
    if (!trimmed) {
      setPhase({ kind: "error", message: "Add a name so you can find this quote later." });
      return;
    }

    setPhase({ kind: "saving" });

    const snapshot = {
      planLabel: PLAN_LABELS[state.planTier],
      lines: state.lines,
      monthlyTotal: math.monthlyTotal,
      savingsMonthly: math.savingsMonthly,
      savingsAnnual: math.savingsAnnual,
      promoTotal: engine.total,
      firstBillLow: math.firstBillLow,
      firstBillHigh: math.firstBillHigh,
      deviceNames: state.devices
        .map((d) => getDevice(d.deviceId)?.name)
        .filter((name): name is string => Boolean(name)),
    };

    try {
      const response = await fetch("/api/quotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          state,
          snapshot,
          asOf,
          customerLabel: trimmed,
          phone: phone.trim() || undefined,
        }),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        setPhase({
          kind: "error",
          message: body.error ?? "Could not save that quote.",
        });
        return;
      }

      setPhase({ kind: "saved" });
    } catch {
      setPhase({
        kind: "error",
        message: "No connection. The quote is still on this device.",
      });
    }
  };

  if (phase.kind === "saved") {
    return (
      <div className="rounded-xl border border-good/30 bg-good/10 p-3.5 text-sm text-good">
        Completed for &ldquo;{label.trim()}&rdquo;. Find it under My month on the
        home screen.
      </div>
    );
  }

  if (phase.kind === "naming" || phase.kind === "saving") {
    return (
      <div className="grid gap-2 rounded-xl border border-border bg-surface p-3.5">
        <label className="text-sm text-muted" htmlFor="quote-label">
          Customer name
        </label>
        <input
          id="quote-label"
          value={label}
          onChange={(event) => setLabel(event.target.value)}
          placeholder="Who is this quote for?"
          maxLength={120}
          autoFocus
          className="w-full rounded-lg bg-surface-2 px-3 py-2.5 text-base outline-none placeholder:text-muted/60"
        />
        <label className="mt-1 text-sm text-muted" htmlFor="quote-phone">
          Phone <span className="text-muted/70">(optional, for follow-up)</span>
        </label>
        <input
          id="quote-phone"
          type="tel"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          placeholder="(555) 555-5555"
          maxLength={30}
          autoComplete="tel"
          className="w-full rounded-lg bg-surface-2 px-3 py-2.5 text-base outline-none placeholder:text-muted/60"
        />
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setPhase({ kind: "idle" })}
            disabled={phase.kind === "saving"}
            className="rounded-lg border border-border py-2.5 text-sm font-medium disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={save}
            disabled={phase.kind === "saving"}
            className="rounded-lg bg-good py-2.5 text-sm font-medium text-background disabled:opacity-50"
          >
            {phase.kind === "saving" ? "Saving…" : "Complete"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-2">
      <button
        type="button"
        onClick={() => setPhase({ kind: "naming" })}
        className="rounded-xl bg-good py-3.5 text-sm font-medium text-background transition-opacity active:opacity-90"
      >
        Complete quote
      </button>
      {phase.kind === "error" && (
        <p className="text-sm text-warn">{phase.message}</p>
      )}
    </div>
  );
}
