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
 * Saves the quote against the signed-in rep.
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

  const save = async () => {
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
        body: JSON.stringify({ state, snapshot, asOf, customerLabel: label }),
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
        Saved{label ? ` as “${label}”` : ""}. It will be there when they call
        back.
      </div>
    );
  }

  if (phase.kind === "naming" || phase.kind === "saving") {
    return (
      <div className="grid gap-2 rounded-xl border border-border bg-surface p-3.5">
        <label className="text-sm text-muted" htmlFor="quote-label">
          Who is this for?
        </label>
        <input
          id="quote-label"
          value={label}
          onChange={(event) => setLabel(event.target.value)}
          placeholder="Name, or anything you'll recognise"
          maxLength={120}
          autoFocus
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
            className="rounded-lg bg-accent py-2.5 text-sm font-medium text-accent-foreground disabled:opacity-50"
          >
            {phase.kind === "saving" ? "Saving…" : "Save"}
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
        className="rounded-xl border border-border py-3.5 text-sm font-medium transition-colors active:bg-surface-2"
      >
        Save quote
      </button>
      {phase.kind === "error" && (
        <p className="text-sm text-warn">{phase.message}</p>
      )}
    </div>
  );
}
