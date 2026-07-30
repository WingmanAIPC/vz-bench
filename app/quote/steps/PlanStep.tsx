"use client";

import { useEffect, useMemo } from "react";
import { Callout, Choice, StepHeading, Stepper, Toggle } from "@/components/ui";
import {
  MAX_PRICED_LINES,
  MYPLAN_TIER_ORDER,
  PLAN_LABELS,
  TABLET_PLAN_LABELS,
  TABLET_PLAN_RATES,
  type MyPlanTier,
  type TabletPlanTier,
  adjustLinePlanCount,
  countsFromLinePlans,
  incrementalMixedLineCost,
  mixedPlanPrice,
  mostCommonMyPlan,
  planPrice,
  simplicityPerLine,
  simplicityQualifiesForReducedRate,
} from "@/config/pricing";
import { runEngine } from "@/lib/engine";
import { money } from "@/lib/quote/math";
import {
  connectedKindOf,
  deviceRole,
  type DeviceIntent,
  type QuoteDeviceState,
  toQuoteContext,
} from "@/lib/quote/state";
import type { StepProps } from "@/lib/quote/stepProps";

const TABLET_TIERS: TabletPlanTier[] = ["welcome", "unlimited", "plus"];

export default function PlanStep({ state, dispatch, asOf }: StepProps) {
  const isSimplicity = state.planFamily === "simplicity";
  const linePlans = state.linePlans;
  const counts = countsFromLinePlans(
    linePlans.length
      ? linePlans
      : Array.from({ length: state.lines }, () => "ultimate" as const),
  );
  const mixed = !isSimplicity ? mixedPlanPrice(linePlans) : null;

  useEffect(() => {
    dispatch({ type: "ensurePhoneLines" });
  }, [dispatch, state.tabletLines, state.watchLines]);

  const tabletSlots = state.devices
    .filter(
      (d) => deviceRole(d) === "connected" && connectedKindOf(d) === "tablet",
    )
    .sort((a, b) => (a.connectedIndex ?? 0) - (b.connectedIndex ?? 0));

  const watchSlots = state.devices
    .filter(
      (d) => deviceRole(d) === "connected" && connectedKindOf(d) === "watch",
    )
    .sort((a, b) => (a.connectedIndex ?? 0) - (b.connectedIndex ?? 0));

  const creditByTier = useMemo(() => {
    const out = {} as Record<MyPlanTier, number>;
    for (const tier of MYPLAN_TIER_ORDER) {
      out[tier] = runEngine(
        toQuoteContext(
          {
            ...state,
            planFamily: "myplan",
            planTier: tier,
            linePlans: Array.from({ length: state.lines }, () => tier),
            devices: state.devices.map((d) => ({ ...d, planTier: tier })),
          },
          asOf,
        ),
      ).total;
    }
    return out;
  }, [state, asOf]);

  const suggestTier = !isSimplicity ? mostCommonMyPlan(linePlans) : null;
  const nextLine =
    suggestTier && state.lines < 4
      ? incrementalMixedLineCost(linePlans, suggestTier)
      : null;
  const nextMixed =
    suggestTier && nextLine !== null
      ? mixedPlanPrice([...linePlans, suggestTier])
      : null;

  const bestCredit = Math.max(...MYPLAN_TIER_ORDER.map((t) => creditByTier[t]));
  const reducedSimplicity = simplicityQualifiesForReducedRate(
    state.txnType,
    state.portIn,
    state.simplicityBillUploaded,
  );
  const existingAccount =
    state.txnType === "aal" || state.txnType === "upgrade";
  const tabletCount = state.tabletLines;
  const watchCount = state.watchLines;

  const simplicityPer = simplicityPerLine(
    state.simplicityDiscounts,
    state.txnType,
    state.portIn,
    state.simplicityBillUploaded,
  );

  function setFamily(planFamily: "myplan" | "simplicity") {
    dispatch({ type: "set", patch: { planFamily } });
  }

  function setCount(tier: MyPlanTier, value: number) {
    const next = adjustLinePlanCount(linePlans, tier, value, state.lines);
    dispatch({ type: "set", patch: { linePlans: next, planFamily: "myplan" } });
  }

  function addSuggestedLine() {
    if (!suggestTier) return;
    dispatch({
      type: "set",
      patch: {
        lines: state.lines + 1,
        linePlans: [...linePlans, suggestTier],
        planFamily: "myplan",
      },
    });
  }

  function setConnectedIntent(slot: QuoteDeviceState, intent: DeviceIntent) {
    if (intent === "byod") {
      dispatch({
        type: "patchDevice",
        key: slot.key,
        patch: {
          deviceMode: "keep-current",
          intent: "byod",
          financingMonths: undefined,
          tradeDeviceId: undefined,
          tradeTier: undefined,
          retail: undefined,
          protect: false,
        },
      });
      return;
    }
    dispatch({
      type: "patchDevice",
      key: slot.key,
      patch: {
        deviceMode: "finance",
        intent: "upgrade",
        protect: true,
      },
    });
  }

  return (
    <div className="grid gap-3">
      <StepHeading
        title="Which plan?"
        hint={`Smartphone plan for ${state.lines} line${state.lines > 1 ? "s" : ""}. Mix myPlans by line count, or pick Simplicity for the whole account.`}
      />

      {existingAccount &&
        !isSimplicity &&
        (state.accountPlan === "grandfathered" ||
          state.accountPlan === "unknown") && (
          <Callout tone="warn" title="Grandfathered AutoPay">
            Switching from a grandfathered / unknown plan: AutoPay is $5/line
            (not the $10 in worksheet rates). Confirm promo eligibility — many
            trade offers need myPlan already, and trade-in can be lower by
            condition.
          </Callout>
        )}

      <div className="grid grid-cols-2 gap-1 rounded-2xl bg-surface-2 p-1">
        <button
          type="button"
          onClick={() => setFamily("myplan")}
          className={`rounded-xl py-2.5 text-sm font-medium transition-colors ${
            !isSimplicity
              ? "bg-background text-foreground"
              : "text-muted hover:text-foreground"
          }`}
        >
          myPlans
        </button>
        <button
          type="button"
          onClick={() => setFamily("simplicity")}
          className={`rounded-xl py-2.5 text-sm font-medium transition-colors ${
            isSimplicity
              ? "bg-background text-foreground"
              : "text-muted hover:text-foreground"
          }`}
        >
          Simplicity
        </button>
      </div>

      {!isSimplicity && (
        <>
          <p className="text-sm text-muted">
            Assign how many lines sit on each myPlan. Every line uses the{" "}
            {state.lines}-line rate for its own tier.
          </p>

          {MYPLAN_TIER_ORDER.map((tier) => {
            const rate = planPrice(tier, state.lines)?.perLine ?? 0;
            const count = counts[tier];
            const subtotal = rate * count;
            const credit = creditByTier[tier];
            const behind = bestCredit - credit;

            return (
              <div
                key={tier}
                className="rounded-2xl border border-border bg-surface p-4"
              >
                <div className="mb-3 flex items-baseline justify-between gap-3">
                  <div>
                    <p className="font-semibold">{PLAN_LABELS[tier]}</p>
                    <p className="text-sm text-muted">
                      {money(rate)}/line at {state.lines} lines
                      {credit > 0 && (
                        <span className="text-good">
                          {" "}
                          · {money(credit)} device credits if all lines
                        </span>
                      )}
                      {behind > 0 && credit > 0 && (
                        <span className="text-warn">
                          {" "}
                          · {money(behind)} less
                        </span>
                      )}
                    </p>
                  </div>
                  <span className="text-lg font-semibold tabular-nums">
                    {money(subtotal)}
                  </span>
                </div>
                <Stepper
                  label={`${PLAN_LABELS[tier]} lines`}
                  value={count}
                  min={0}
                  max={state.lines}
                  onChange={(value) => setCount(tier, value)}
                />
              </div>
            );
          })}

          {mixed && (
            <div className="rounded-2xl border border-accent/40 bg-accent-soft/40 px-4 py-3">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-sm font-medium">Plan total</span>
                <span className="text-xl font-semibold tabular-nums">
                  {money(mixed.total)}
                  <span className="text-sm font-normal text-muted">/mo</span>
                </span>
              </div>
              <p className="mt-1 text-xs text-muted">
                {mixed.breakdown
                  .map(
                    (row) =>
                      `${row.count}× ${PLAN_LABELS[row.tier]} @ ${money(row.perLine)}`,
                  )
                  .join(" · ")}
              </p>
            </div>
          )}
        </>
      )}

      {isSimplicity && (
        <>
          <div className="rounded-2xl border border-accent bg-accent-soft/50 p-4">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-semibold">{PLAN_LABELS.simplicity}</span>
              <span className="text-right tabular-nums">
                <span className="text-lg font-semibold">
                  {money(simplicityPer)}
                </span>
                <span className="text-sm text-muted">/line</span>
              </span>
            </div>
            <p className="mt-1 text-sm text-muted">
              {money(simplicityPer * state.lines)}/mo total · flat at every line
              count
            </p>
          </div>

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

      {state.lines > MAX_PRICED_LINES && !isSimplicity && (
        <Callout tone="warn" title="Past the worksheet table">
          The worksheet prices 1–3 lines and a flat 4+ rate. {state.lines} lines
          holds the 4+ rate here — confirm the real price before you quote it.
        </Callout>
      )}

      {!isSimplicity && nextLine !== null && nextMixed && suggestTier && (
        <NextLineBanner
          lineNumber={state.lines + 1}
          cost={nextLine}
          tierLabel={PLAN_LABELS[suggestTier]}
          from={mixed?.total ?? 0}
          to={nextMixed.total}
          onAdd={addSuggestedLine}
        />
      )}

      {tabletCount > 0 && (
        <div className="mt-2 grid gap-3">
          <StepHeading
            title="Tablet plan"
            hint={`One tier for all ${tabletCount} tablet line${tabletCount > 1 ? "s" : ""}. 50% seats (if any) apply after watches.`}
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
          <ConnectedBringOwnSection
            title="Tablet lines"
            noun="tablet"
            slots={tabletSlots}
            onIntent={setConnectedIntent}
          />
        </div>
      )}

      {watchCount > 0 && (
        <div className="mt-2 grid gap-3">
          <Callout title="Watch service">
            {watchCount} watch line{watchCount > 1 ? "s" : ""} — Number Share at
            $15/mo each. 50% seats from the phone plan apply automatically — no
            picker needed.
          </Callout>
          <ConnectedBringOwnSection
            title="Watch lines"
            noun="watch"
            slots={watchSlots}
            onIntent={setConnectedIntent}
          />
        </div>
      )}

      {tabletCount === 0 && watchCount === 0 && (
        <Callout title="Connected devices">
          Set tablet or watch lines on Who, then pick the tablet plan here. Mark
          BYOD when they are bringing a cellular tablet or watch they already
          own.
        </Callout>
      )}
    </div>
  );
}

function ConnectedBringOwnSection({
  title,
  noun,
  slots,
  onIntent,
}: {
  title: string;
  noun: string;
  slots: QuoteDeviceState[];
  onIntent: (slot: QuoteDeviceState, intent: DeviceIntent) => void;
}) {
  return (
    <div className="grid gap-3">
      <p className="text-xs font-medium uppercase tracking-wider text-muted">
        {title}
      </p>
      <p className="text-sm leading-relaxed text-muted">
        Buying new, or bringing a cellular {noun} they already own? Service
        still bills either way — BYOD just skips a device payment.
      </p>
      {slots.map((slot, index) => (
        <div
          key={slot.key}
          className="rounded-2xl border border-border bg-surface p-4"
        >
          <p className="mb-2 text-sm font-semibold">
            {noun.charAt(0).toUpperCase() + noun.slice(1)} {index + 1}
          </p>
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-surface-2 p-1">
            <button
              type="button"
              onClick={() => onIntent(slot, "byod")}
              className={`rounded-lg px-3 py-2.5 text-left transition-colors ${
                slot.intent === "byod"
                  ? "bg-background text-foreground"
                  : "text-muted hover:text-foreground"
              }`}
            >
              <span className="block text-sm font-medium">BYOD</span>
              <span className="mt-0.5 block text-xs text-muted">
                Bring their own
              </span>
            </button>
            <button
              type="button"
              onClick={() => onIntent(slot, "upgrade")}
              className={`rounded-lg px-3 py-2.5 text-left transition-colors ${
                slot.intent === "upgrade"
                  ? "bg-background text-foreground"
                  : "text-muted hover:text-foreground"
              }`}
            >
              <span className="block text-sm font-medium">Buying</span>
              <span className="mt-0.5 block text-xs text-muted">
                New at Best Buy
              </span>
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

function NextLineBanner({
  lineNumber,
  cost,
  tierLabel,
  from,
  to,
  onAdd,
}: {
  lineNumber: number;
  cost: number;
  tierLabel: string;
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
        Another {tierLabel} line would only be{" "}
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
