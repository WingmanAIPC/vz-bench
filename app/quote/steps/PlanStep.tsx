"use client";

import { useMemo } from "react";
import { Callout, Choice, StepHeading, Toggle } from "@/components/ui";
import {
  MAX_PRICED_LINES,
  PLAN_LABELS,
  TABLET_PLAN_LABELS,
  TABLET_PLAN_RATES,
  type TabletPlanTier,
  incrementalLineCost,
  planPrice,
  simplicityPerLine,
  simplicityQualifiesForReducedRate,
} from "@/config/pricing";
import { getDevice } from "@/data/devices";
import { runEngine } from "@/lib/engine";
import type { PlanTier } from "@/lib/engine/types";
import { money } from "@/lib/quote/math";
import { toQuoteContext } from "@/lib/quote/state";
import type { StepProps } from "@/lib/quote/stepProps";

const TIERS: PlanTier[] = ["ultimate", "plus", "welcome", "simplicity"];
const TABLET_TIERS: TabletPlanTier[] = ["welcome", "unlimited", "plus"];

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
    state.txnType,
    state.portIn,
    state.simplicityBillUploaded,
  );
  const existingAccount =
    state.txnType === "aal" || state.txnType === "upgrade";
  const tabletCount = state.devices.filter(
    (d) => getDevice(d.deviceId)?.kind === "tablet",
  ).length;
  const watchCount = state.devices.filter(
    (d) => getDevice(d.deviceId)?.kind === "watch",
  ).length;

  return (
    <div className="grid gap-3">
      <StepHeading
        title="Which plan?"
        hint={`Smartphone plan for ${state.lines} line${state.lines > 1 ? "s" : ""}. Tablets and watches bill separately.`}
      />

      {TIERS.map((tier) => {
        const price =
          tier === "simplicity"
            ? {
                perLine: simplicityPerLine(
                  state.simplicityDiscounts,
                  state.txnType,
                  state.portIn,
                  state.simplicityBillUploaded,
                ),
                total:
                  simplicityPerLine(
                    state.simplicityDiscounts,
                    state.txnType,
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
            {existingAccount
              ? "$45/line on upgrades and add-a-line — the $30 switcher rate is only for new accounts and prepaid-to-postpaid."
              : reducedSimplicity
                ? state.txnType === "pre-to-post"
                  ? "Prepaid to postpaid qualifies for $30/line. Those Who Serve is an extra 10% off in add-ons."
                  : state.portIn
                    ? "Porting a number in qualifies for $30/line. Those Who Serve is an extra 10% off in add-ons."
                    : "Previous bill uploaded — $30/line. Those Who Serve is an extra 10% off in add-ons."
                : "$45/line without a port-in or uploaded bill. Port a number or confirm bill upload below for $30/line."}{" "}
            Handsets go on a Simplicity Plus or Pro tier rather than a normal
            device payment, and Simplicity does not qualify for in-market device
            offers.
          </Callout>

          {!existingAccount &&
            state.txnType !== "pre-to-post" &&
            !state.portIn && (
              <Toggle
                label="Previous bill uploaded"
                detail="Customer provided their current carrier bill — qualifies for $30/line on a new account."
                checked={state.simplicityBillUploaded}
                onChange={(simplicityBillUploaded) =>
                  dispatch({ type: "set", patch: { simplicityBillUploaded } })
                }
              />
            )}
        </>
      )}

      {state.lines > MAX_PRICED_LINES && state.planTier !== "simplicity" && (
        <Callout tone="warn" title="Past the worksheet table">
          The worksheet prices 1–3 lines and a flat 4+ rate. {state.lines} lines
          holds the 4+ rate here — confirm the real price before you quote it.
        </Callout>
      )}

      {nextLine !== null && state.lines < 4 && (
        <NextLineBanner
          lineNumber={state.lines + 1}
          cost={nextLine}
          from={planPrice(state.planTier, state.lines)?.total ?? 0}
          to={planPrice(state.planTier, state.lines + 1)?.total ?? 0}
          onAdd={() =>
            dispatch({ type: "set", patch: { lines: state.lines + 1 } })
          }
        />
      )}

      {tabletCount > 0 && (
        <div className="mt-2 grid gap-3">
          <StepHeading
            title="Tablet plan"
            hint={`One tier for all ${tabletCount} tablet${tabletCount > 1 ? "s" : ""} in the basket. 50% seats (if any) apply after watches.`}
          />
          {TABLET_TIERS.map((tier) => (
            <Choice
              key={tier}
              selected={state.tabletPlanTier === tier}
              onClick={() =>
                dispatch({ type: "set", patch: { tabletPlanTier: tier } })
              }
              title={TABLET_PLAN_LABELS[tier]}
              detail={`${money(TABLET_PLAN_RATES[tier])}/mo per tablet before any 50% seat`}
              right={
                <span className="shrink-0 text-lg font-semibold tabular-nums">
                  {money(TABLET_PLAN_RATES[tier])}
                </span>
              }
            />
          ))}
        </div>
      )}

      {watchCount > 0 && tabletCount === 0 && (
        <Callout title="Watch service">
          Watches use Number Share at $15/mo each. 50% seats from the phone plan
          apply automatically — no picker needed.
        </Callout>
      )}
    </div>
  );
}

/**
 * The single most persuasive number on this screen. Adding a third line to a
 * two-line Ultimate account is $40, not $70 — the per-line rate drops for every
 * existing line at the same time. Phrasing it as what the line *would only be*
 * is the difference between a rep mentioning it and a customer buying it.
 */
function NextLineBanner({
  lineNumber,
  cost,
  from,
  to,
  onAdd,
}: {
  lineNumber: number;
  cost: number;
  from: number;
  to: number;
  onAdd: () => void;
}) {
  return (
    <div className="rounded-2xl border border-good/40 bg-good/10 p-4">
      <p className="text-xs font-medium uppercase tracking-wider text-muted">
        Worth offering
      </p>
      <p className="mt-1.5 text-lg font-semibold leading-snug">
        Line {lineNumber} would only be{" "}
        <span className="text-good">{money(cost)} a month</span>
      </p>
      <p className="mt-1 text-sm leading-relaxed text-muted">
        Takes the account from {money(from)} to {money(to)}, because the
        per-line rate drops for every line they already have.
      </p>
      <button
        type="button"
        onClick={onAdd}
        className="mt-3 rounded-xl bg-good/20 px-4 py-2.5 text-sm font-medium text-good transition-opacity hover:opacity-90"
      >
        Add line {lineNumber}
      </button>
    </div>
  );
}
