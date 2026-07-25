"use client";

import { useMemo } from "react";
import { Callout, StepHeading } from "@/components/ui";
import {
  MAX_PRICED_LINES,
  PLAN_LABELS,
  incrementalLineCost,
  planPrice,
} from "@/config/pricing";
import { runEngine } from "@/lib/engine";
import type { PlanTier } from "@/lib/engine/types";
import { money } from "@/lib/quote/math";
import { toQuoteContext } from "@/lib/quote/state";
import type { StepProps } from "@/lib/quote/stepProps";

const TIERS: PlanTier[] = ["ultimate", "plus", "welcome"];

export default function PlanStep({ state, dispatch, asOf }: StepProps) {
  /**
   * Device credits are re-run for every tier, not just the selected one.
   * Plan choice moves device value as much as it moves plan price — a Tier 1
   * trade is $830 on Ultimate and $360 on Welcome for a non-port upgrade — and
   * a wizard that hides that is quietly steering the rep wrong.
   */
  const creditByTier = useMemo(() => {
    const out: Record<PlanTier, number> = { ultimate: 0, plus: 0, welcome: 0 };
    for (const tier of TIERS) {
      out[tier] = runEngine(
        toQuoteContext({ ...state, planTier: tier }, asOf),
      ).total;
    }
    return out;
  }, [state, asOf]);

  const nextLine = incrementalLineCost(state.planTier, state.lines);
  const bestCredit = Math.max(...TIERS.map((t) => creditByTier[t]));

  return (
    <div className="grid gap-3">
      <StepHeading
        title="Which plan?"
        hint={`Priced for ${state.lines} line${state.lines > 1 ? "s" : ""}, per line and total.`}
      />

      {TIERS.map((tier) => {
        const price = planPrice(tier, state.lines);
        const credit = creditByTier[tier];
        const selected = state.planTier === tier;
        const behind = bestCredit - credit;

        return (
          <button
            key={tier}
            type="button"
            onClick={() => dispatch({ type: "set", patch: { planTier: tier } })}
            aria-pressed={selected}
            className={`rounded-2xl border p-4 text-left transition-colors ${
              selected
                ? "border-accent bg-accent-soft/50"
                : "border-border bg-surface hover:bg-surface-2"
            }`}
          >
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-semibold">{PLAN_LABELS[tier]}</span>
              <span className="text-right tabular-nums">
                <span className="text-lg font-semibold">
                  {money(price?.perLine ?? 0)}
                </span>
                <span className="text-sm text-muted">/line</span>
              </span>
            </div>
            <div className="mt-1 flex items-baseline justify-between gap-3 text-sm text-muted">
              <span>
                {credit > 0 ? (
                  <span className="text-good">
                    {money(credit)} in device credits
                  </span>
                ) : (
                  "No device credits yet"
                )}
                {behind > 0 && credit > 0 && (
                  <span className="text-warn"> · {money(behind)} less</span>
                )}
              </span>
              <span className="tabular-nums">
                {money(price?.total ?? 0)}/mo total
              </span>
            </div>
          </button>
        );
      })}

      {state.lines >= MAX_PRICED_LINES && (
        <Callout tone="warn" title="Past the guide's table">
          The 7/23 guide only prices up to {MAX_PRICED_LINES} lines. Anything
          beyond holds the {MAX_PRICED_LINES}-line rate here — confirm the real
          price before you quote it.
        </Callout>
      )}

      {nextLine !== null && state.lines < MAX_PRICED_LINES && (
        <Callout
          tone={state.lines === 4 ? "warn" : "muted"}
          title={`Line ${state.lines + 1} costs ${money(nextLine)}`}
        >
          {state.lines === 4
            ? "Four lines is the per-line floor. The fifth line costs more than any single line does at four, which is worth saying out loud before they add it."
            : `Adding it takes the account from ${money(planPrice(state.planTier, state.lines)?.total ?? 0)} to ${money(planPrice(state.planTier, state.lines + 1)?.total ?? 0)} a month.`}
        </Callout>
      )}
    </div>
  );
}
