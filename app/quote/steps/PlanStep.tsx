"use client";

import { useMemo } from "react";
import { Callout, StepHeading, Toggle } from "@/components/ui";
import {
  MAX_PRICED_LINES,
  PLAN_LABELS,
  incrementalLineCost,
  planPrice,
  simplicityPerLine,
  simplicityQualifiesForReducedRate,
} from "@/config/pricing";
import { runEngine } from "@/lib/engine";
import type { PlanTier } from "@/lib/engine/types";
import { money } from "@/lib/quote/math";
import { toQuoteContext } from "@/lib/quote/state";
import type { StepProps } from "@/lib/quote/stepProps";

const TIERS: PlanTier[] = ["ultimate", "plus", "welcome", "simplicity"];

export default function PlanStep({ state, dispatch, asOf }: StepProps) {
  /**
   * Device credits are re-run for every tier, not just the selected one.
   * Plan choice moves device value as much as it moves plan price — a Tier 1
   * trade is $830 on Ultimate and $360 on Welcome for a non-port upgrade — and
   * a wizard that hides that is quietly steering the rep wrong.
   */
  const creditByTier = useMemo(() => {
    const out = {} as Record<PlanTier, number>;
    for (const tier of TIERS) {
      out[tier] = runEngine(
        toQuoteContext({ ...state, planTier: tier }, asOf),
      ).total;
    }
    return out;
  }, [state, asOf]);

  const nextLine = incrementalLineCost(state.planTier, state.lines);
  const bestCredit = Math.max(...TIERS.map((t) => creditByTier[t]));
  const reducedSimplicity = simplicityQualifiesForReducedRate(
    state.portIn,
    state.simplicityBillUploaded,
  );

  return (
    <div className="grid gap-3">
      <StepHeading
        title="Which plan?"
        hint={`Priced for ${state.lines} line${state.lines > 1 ? "s" : ""}, per line and total.`}
      />

      {TIERS.map((tier) => {
        const price =
          tier === "simplicity"
            ? {
                perLine: simplicityPerLine(
                  state.simplicityDiscounts,
                  state.portIn,
                  state.simplicityBillUploaded,
                ),
                total:
                  simplicityPerLine(
                    state.simplicityDiscounts,
                    state.portIn,
                    state.simplicityBillUploaded,
                  ) * state.lines,
                estimated: false,
              }
            : planPrice(tier, state.lines);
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
                {price ? (
                  <>
                    <span className="text-lg font-semibold">
                      {money(price.perLine)}
                    </span>
                    <span className="text-sm text-muted">/line</span>
                  </>
                ) : (
                  <span className="text-sm text-warn">Not priced yet</span>
                )}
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
                {price ? `${money(price.total)}/mo total` : "Plan price unknown"}
              </span>
            </div>
          </button>
        );
      })}

      {state.planTier === "simplicity" && (
        <>
          <Callout title="Simplicity line rate">
            {reducedSimplicity
              ? state.portIn
                ? "Porting a number in qualifies for $30/line. Those Who Serve is an extra 10% off in add-ons."
                : "Previous bill uploaded — $30/line. Those Who Serve is an extra 10% off in add-ons."
              : "$45/line without a port-in or uploaded bill. Port a number or confirm bill upload below for $30/line."}{" "}
            Handsets go on a Simplicity Plus or Pro tier rather than a normal
            device payment, and Simplicity does not qualify for in-market device
            offers.
          </Callout>

          {!state.portIn && (
            <Toggle
              label="Previous bill uploaded"
              detail="Customer provided their current carrier bill — qualifies for $30/line."
              checked={state.simplicityBillUploaded}
              onChange={(simplicityBillUploaded) =>
                dispatch({ type: "set", patch: { simplicityBillUploaded } })
              }
            />
          )}
        </>
      )}

      {state.lines >= MAX_PRICED_LINES && state.planTier !== "simplicity" && (
        <Callout tone="warn" title="Past the guide's table">
          The 7/23 guide only prices up to {MAX_PRICED_LINES} lines. Anything
          beyond holds the {MAX_PRICED_LINES}-line rate here — confirm the real
          price before you quote it.
        </Callout>
      )}

      {nextLine !== null && state.lines < MAX_PRICED_LINES && (
        <NextLineBanner
          lineNumber={state.lines + 1}
          cost={nextLine}
          from={planPrice(state.planTier, state.lines)?.total ?? 0}
          to={planPrice(state.planTier, state.lines + 1)?.total ?? 0}
          isFifth={state.lines === 4}
          onAdd={() =>
            dispatch({ type: "set", patch: { lines: state.lines + 1 } })
          }
        />
      )}
    </div>
  );
}

/**
 * The single most persuasive number on this screen. Adding a third line to a
 * two-line Ultimate account is $40, not $63 — the per-line rate drops for every
 * existing line at the same time. Phrasing it as what the line *would only be*
 * is the difference between a rep mentioning it and a customer buying it.
 */
function NextLineBanner({
  lineNumber,
  cost,
  from,
  to,
  isFifth,
  onAdd,
}: {
  lineNumber: number;
  cost: number;
  from: number;
  to: number;
  isFifth: boolean;
  onAdd: () => void;
}) {
  return (
    <div
      className={`rounded-2xl border p-4 ${
        isFifth ? "border-warn/40 bg-warn/10" : "border-good/40 bg-good/10"
      }`}
    >
      <p className="text-xs font-medium uppercase tracking-wider text-muted">
        {isFifth ? "Worth saying out loud" : "Worth offering"}
      </p>
      <p className="mt-1.5 text-lg font-semibold leading-snug">
        Line {lineNumber} would only be{" "}
        <span className={isFifth ? "text-warn" : "text-good"}>
          {money(cost)} a month
        </span>
      </p>
      <p className="mt-1 text-sm leading-relaxed text-muted">
        {isFifth
          ? `Four lines is the per-line floor, so the fifth costs more than any single line does at four. It takes the account from ${money(from)} to ${money(to)}.`
          : `Takes the account from ${money(from)} to ${money(to)}, because the per-line rate drops for every line they already have.`}
      </p>
      <button
        type="button"
        onClick={onAdd}
        className={`mt-3 rounded-xl px-4 py-2.5 text-sm font-medium transition-opacity hover:opacity-90 ${
          isFifth ? "bg-warn/20 text-warn" : "bg-good/20 text-good"
        }`}
      >
        Add line {lineNumber}
      </button>
    </div>
  );
}
