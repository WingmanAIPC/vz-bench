"use client";

import { useCallback, useMemo, useState } from "react";
import Toast from "@/components/Toast";
import { StepHeading } from "@/components/ui";
import { PERKS, PLAN_LABELS } from "@/config/pricing";
import { MEMBERSHIPS } from "@/config/protection";
import { getDevice } from "@/data/devices";
import { getTradeDevice } from "@/data/tradeTiers";
import { money } from "@/lib/quote/math";
import { appliedFirmTotal, isPromoApplied } from "@/lib/quote/promoApply";
import type { QuoteDeviceState } from "@/lib/quote/state";
import type { StepProps } from "@/lib/quote/stepProps";
import SaveQuote from "../SaveQuote";

/** Names the actual handset where we have it — "Tier 2" means nothing to a customer. */
function tradeSuffix(entry: QuoteDeviceState): string {
  const traded = entry.tradeDeviceId
    ? getTradeDevice(entry.tradeDeviceId)
    : undefined;
  if (traded) return ` (trading a ${traded.name})`;
  if (entry.tradeTier) return ` (Tier ${entry.tradeTier} trade)`;
  return "";
}

function deviceModeLabel(entry: QuoteDeviceState): string {
  const mode = entry.deviceMode ?? "finance";
  if (mode === "keep-current") return " — keeping current phone";
  if (mode === "outright") return " — paying outright at Best Buy";
  return "";
}

export default function ResultStep({
  state,
  engine,
  math,
  asOf,
  onStartNew,
}: StepProps & { onStartNew?: () => void }) {
  const [showCopied, setShowCopied] = useState(false);
  const dismissToast = useCallback(() => setShowCopied(false), []);

  const tape = useMemo(
    () => buildTape(state, engine, math),
    [state, engine, math],
  );

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(tape);
      setShowCopied(true);
    } catch {
      setShowCopied(false);
    }
  };

  const savingsVsCurrent =
    state.currentBill && state.currentBill > 0
      ? state.currentBill - math.monthlyTotal
      : null;

  const financedDevices = state.devices.filter(
    (d) => (d.deviceMode ?? "finance") === "finance",
  );

  const appliedStack = engine.byDevice
    .flatMap((d) => d.bestStack)
    .filter((item) =>
      isPromoApplied(state.appliedPromos, item.deviceKey, item.promo.id),
    );
  const appliedTotal = appliedFirmTotal(appliedStack, state.appliedPromos);

  return (
    <div className="grid gap-4">
      <StepHeading
        title="The numbers"
        hint={`Monthly totals split by who bills it — Verizon for service and myPlan DPP, Best Buy for Simplicity handsets, protection, and outright purchases.`}
      />

      <div className="rounded-2xl border border-border bg-surface p-5">
        <p className="mb-3 text-xs font-medium uppercase tracking-wider text-muted">
          Verizon bill
        </p>

        {math.planBreakdown.length > 1 ? (
          <>
            {math.planBreakdown.map((row) => (
              <Row
                key={row.tier}
                label={`${row.count}× ${PLAN_LABELS[row.tier]}`}
                value={money(row.subtotal)}
              >
                {money(row.perLine)}/line at {state.lines} lines
              </Row>
            ))}
            <Row label="Plan total" value={money(math.planTotal)}>
              Mixed myPlans · shared {state.lines}-line rates
            </Row>
          </>
        ) : (
          <Row
            label={
              math.planBreakdown[0]
                ? PLAN_LABELS[math.planBreakdown[0].tier]
                : PLAN_LABELS[state.planTier]
            }
            value={money(math.planTotal)}
          >
            {math.verizonOneMonthly > 0
              ? "Included in Verizon One below"
              : `${state.lines} smartphone line${state.lines > 1 ? "s" : ""} at ${money(math.planPerLine)} each`}
          </Row>
        )}

        {math.connectedMonthly > 0 && (
          <Row
            label="Connected devices"
            value={money(math.connectedMonthly)}
            strike={
              math.connectedDiscountMonthly > 0
                ? money(math.connectedGrossMonthly)
                : undefined
            }
          >
            {math.connectedLines
              .map((line) =>
                line.discounted
                  ? `${line.label} ${money(line.billed)} (50% off)`
                  : `${line.label} ${money(line.billed)}`,
              )
              .join(" · ")}
          </Row>
        )}

        {math.myPlanDiscountMonthly > 0 && (
          <Row
            label={
              math.myPlanDiscount === "student"
                ? "Student discount"
                : "Those Who Serve"
            }
            value={`−${money(math.myPlanDiscountMonthly)}`}
          >
            myPlan account credit at {state.lines} line
            {state.lines > 1 ? "s" : ""}
          </Row>
        )}

        {math.autopayShortfallMonthly > 0 && (
          <Row
            label="AutoPay (existing switch)"
            value={money(math.autopayShortfallMonthly)}
          >
            Worksheet rates assume $10/line; grandfathered switch is $5 — adding
            the difference
          </Row>
        )}

        {state.perks.length > 0 && (
          <Row label="Perks" value={money(math.perksTotal)}>
            {PERKS.filter((p) => state.perks.includes(p.id))
              .map((p) => p.name)
              .join(", ")}
          </Row>
        )}

        {math.verizonDeviceNetMonthly > 0 && (
          <Row
            label="Device payments"
            value={money(math.verizonDeviceNetMonthly)}
            strike={
              math.creditMonthly > 0 ? money(math.deviceGrossMonthly) : undefined
            }
          >
            {math.creditMonthly > 0
              ? `${money(math.deviceGrossMonthly)} less ${money(math.creditMonthly)} in monthly credits`
              : `Over ${math.financingTermMonths} months`}
            {math.devicesMissingRetail > 0 &&
              ` · ${math.devicesMissingRetail} missing a retail price`}
          </Row>
        )}

        {math.verizonOneMonthly > 0 && (
          <Row label="Verizon One" value={money(math.verizonOneMonthly)}>
            Simplicity + home internet · {state.lines} line
            {state.lines > 1 ? "s" : ""} · taxes & fees included
          </Row>
        )}

        {math.homeInternet && math.verizonOneMonthly === 0 && (
          <Row label="Home internet" value={money(math.homeInternetMonthly)}>
            {math.homeInternet.name} · {math.homeInternet.speeds}
            {math.homeInternetSavings > 0 &&
              ` · ${money(math.homeInternetSavings)} off for having mobile`}
          </Row>
        )}

        <div className="mt-4 flex items-baseline justify-between border-t border-border pt-4">
          <span className="font-semibold">Verizon monthly</span>
          <span className="text-2xl font-semibold tabular-nums">
            {money(math.verizonMonthlyTotal)}
          </span>
        </div>
      </div>

      {(math.bestBuyDeviceNetMonthly > 0 ||
        math.protectionTotal > 0 ||
        math.bestBuyOneTimeTotal > 0) && (
        <div className="rounded-2xl border border-border bg-surface p-5">
          <p className="mb-3 text-xs font-medium uppercase tracking-wider text-muted">
            Best Buy
          </p>

          {math.bestBuyDeviceNetMonthly > 0 && (
            <Row
              label="Phone financing"
              value={money(math.bestBuyDeviceNetMonthly)}
              strike={
                math.creditMonthly > 0 ? money(math.deviceGrossMonthly) : undefined
              }
            >
              {math.financedByDevice.length > 1 &&
              new Set(math.financedByDevice.map((d) => d.months)).size > 1
                ? math.financedByDevice
                    .map((d) => `${money(d.monthly)}/${d.months}mo`)
                    .join(" · ")
                : `Simplicity · ${math.financingTermMonths} months`}
              {math.creditMonthly > 0 &&
                ` · ${money(math.creditMonthly)} in monthly credits`}
            </Row>
          )}

          {math.protectionTotal > 0 && (
            <Row label="Protection" value={money(math.protectionTotal)}>
              {state.membership === "total"
                ? `${MEMBERSHIPS.total.name}, ${money(MEMBERSHIPS.total.annual)}/yr, covering ${math.protection?.perDevice.length ?? 0} device${(math.protection?.perDevice.length ?? 0) > 1 ? "s" : ""}`
                : (math.protection?.perDevice.map((p) => p.planName).join(", ") ??
                  "")}
            </Row>
          )}

          {math.bestBuyOneTimeTotal > 0 && (
            <Row label="Phones (outright)" value={money(math.bestBuyOneTimeTotal)}>
              One-time purchase, before tax
            </Row>
          )}

          <div className="mt-4 flex items-baseline justify-between border-t border-border pt-4">
            <span className="font-semibold">Best Buy monthly</span>
            <span className="text-2xl font-semibold tabular-nums">
              {money(math.bestBuyMonthlyTotal)}
            </span>
          </div>

          {math.bestBuyOneTimeTotal > 0 && (
            <p className="mt-2 text-right text-sm text-muted">
              Plus {money(math.bestBuyOneTimeTotal)} upfront for outright phones
              (taxes included at checkout)
            </p>
          )}
        </div>
      )}

      <div className="rounded-2xl border border-accent/30 bg-accent-soft/20 p-5">
        <div className="flex items-baseline justify-between">
          <span className="font-semibold">Combined monthly</span>
          <span className="text-2xl font-semibold tabular-nums">
            {money(math.monthlyTotal)}
          </span>
        </div>

        {savingsVsCurrent !== null && (
          <p
            className={`mt-1 text-right text-sm ${savingsVsCurrent > 0 ? "text-good" : "text-muted"}`}
          >
            {savingsVsCurrent > 0
              ? `${money(savingsVsCurrent)} a month less than the ${money(state.currentBill ?? 0)} they pay now`
              : `${money(Math.abs(savingsVsCurrent))} a month more than they pay now`}
          </p>
        )}
      </div>

      {math.savingsMonthly > 0 && (
        <div className="rounded-2xl border border-good/30 bg-good/5 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-good">
            What they&rsquo;re saving
          </p>
          <div className="mt-3 flex items-end justify-between gap-4">
            <div>
              <p className="text-3xl font-semibold tabular-nums text-good">
                {money(math.savingsMonthly)}
              </p>
              <p className="text-sm text-muted">a month</p>
            </div>
            <div className="text-right">
              <p className="text-3xl font-semibold tabular-nums text-good">
                {money(math.savingsAnnual)}
              </p>
              <p className="text-sm text-muted">a year</p>
            </div>
          </div>
          <div className="mt-4 grid gap-1.5 border-t border-good/20 pt-3">
            {math.savingsBreakdown.map((line) => (
              <div
                key={line.label}
                className="flex items-baseline justify-between gap-3 text-sm"
              >
                <span className="text-muted">{line.label}</span>
                <span className="tabular-nums">{money(line.monthly)}/mo</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-border bg-surface p-5">
        <p className="text-xs font-medium uppercase tracking-wider text-muted">
          First bill
        </p>
        <p className="mt-1 text-2xl font-semibold tabular-nums">
          {money(math.firstBillLow)}
          <span className="mx-1.5 text-lg font-normal text-muted">to</span>
          {money(math.firstBillHigh)}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Verizon&apos;s first bill is almost never one clean month. It usually
          covers the leftover days in the current cycle{" "}
          <span className="text-foreground">plus</span> the next full month up
          front
          {math.activationTotal > 0
            ? `, plus about ${money(math.activationTotal)} in activation or upgrade fees`
            : ""}
          .
        </p>
        <div className="mt-3 grid gap-2 border-t border-border pt-3 text-sm sm:grid-cols-2">
          <div className="rounded-xl bg-surface-2 px-3 py-2.5">
            <p className="text-xs uppercase tracking-wider text-muted">
              Closer to {money(math.firstBillLow)}
            </p>
            <p className="mt-0.5 text-muted">
              If they activate near a cycle start — roughly one month
              {math.activationTotal > 0 ? " + fees" : ""}.
            </p>
          </div>
          <div className="rounded-xl bg-surface-2 px-3 py-2.5">
            <p className="text-xs uppercase tracking-wider text-muted">
              Closer to {money(math.firstBillHigh)}
            </p>
            <p className="mt-0.5 text-muted">
              If they activate mid-cycle — partial month + next month billed
              together
              {math.activationTotal > 0 ? " + fees" : ""}.
            </p>
          </div>
        </div>
      </div>

      <Stat
        label={`${math.financingTermMonths}-month total`}
        value={money(math.termTotal)}
        detail="Service, devices, and fees over the financing term, after one-time credits"
      />

      {(appliedTotal > 0 || math.oneTimeCredits > 0 || engine.upTo > 0) && (
        <div className="rounded-2xl border border-good/30 bg-good/5 p-5">
          <p className="mb-3 text-sm font-semibold text-good">
            {money(appliedTotal)} in promotions
          </p>
          <div className="grid gap-2">
            {appliedStack.map((item) => (
                <div
                  key={`${item.deviceKey}:${item.promo.id}`}
                  className="flex items-baseline justify-between gap-3 text-sm"
                >
                  <span className="min-w-0 text-muted">{item.promo.title}</span>
                  <span className="shrink-0 tabular-nums">
                    {item.promo.valuesPending
                      ? "check OST"
                      : `${item.value.isMaximum ? "up to " : ""}${money(item.value.amountOff)}`}
                  </span>
                </div>
              ))}
          </div>
        </div>
      )}

      {financedDevices.length > 0 && (
        <div className="rounded-2xl border border-border bg-surface p-5">
          <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted">
            Devices on the order
          </p>
          <ul className="grid gap-1">
            {state.devices.map((entry) => {
              const device = getDevice(entry.deviceId);
              if (!device) return null;
              return (
                <li key={entry.key} className="text-sm text-muted">
                  {device.name}
                  {deviceModeLabel(entry)}
                  {tradeSuffix(entry)}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {math.caveats.length > 0 && (
        <div className="rounded-2xl border border-border bg-surface p-5">
          <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted">
            What this does not account for
          </p>
          <ul className="grid gap-1.5">
            {math.caveats.map((caveat) => (
              <li key={caveat} className="text-sm leading-relaxed text-muted">
                {caveat}
              </li>
            ))}
          </ul>
        </div>
      )}

      <button
        type="button"
        onClick={copy}
        className="rounded-xl border border-border py-3.5 text-sm font-medium transition-colors active:bg-surface-2"
      >
        Copy as text
      </button>

      <SaveQuote state={state} engine={engine} math={math} asOf={asOf} />

      {onStartNew && (
        <button
          type="button"
          onClick={onStartNew}
          className="rounded-xl border border-dashed border-border py-3.5 text-sm font-medium text-muted transition-colors hover:text-foreground"
        >
          Start new quote
        </button>
      )}

      {showCopied && <Toast message="Copied to clipboard" onDismiss={dismissToast} />}
    </div>
  );
}

function Row({
  label,
  value,
  strike,
  children,
}: {
  label: string;
  value: string;
  strike?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="border-b border-border py-3 first:pt-0 last:border-0">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-medium">{label}</span>
        <span className="shrink-0 tabular-nums">
          {strike && (
            <span className="mr-2 text-muted line-through">{strike}</span>
          )}
          {value}
        </span>
      </div>
      {children && (
        <p className="mt-0.5 text-sm leading-relaxed text-muted">{children}</p>
      )}
    </div>
  );
}

function Stat({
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
      <p className="mt-1 text-lg font-semibold tabular-nums">{value}</p>
      <p className="mt-0.5 text-xs leading-relaxed text-muted">{detail}</p>
    </div>
  );
}

function buildTape(
  state: StepProps["state"],
  engine: StepProps["engine"],
  math: StepProps["math"],
): string {
  const lines: string[] = [];

  lines.push(
    state.planFamily === "simplicity"
      ? `${PLAN_LABELS.simplicity} — ${state.lines} smartphone line${state.lines > 1 ? "s" : ""}`
      : math.planBreakdown.length > 1
        ? `Mixed myPlans — ${state.lines} smartphone line${state.lines > 1 ? "s" : ""}`
        : `${PLAN_LABELS[state.planTier]} — ${state.lines} smartphone line${state.lines > 1 ? "s" : ""}`,
  );
  lines.push("");
  lines.push("Verizon bill:");
  if (math.planBreakdown.length > 1) {
    for (const row of math.planBreakdown) {
      lines.push(
        `  ${row.count}× ${PLAN_LABELS[row.tier]}: ${money(row.subtotal)}/mo (${money(row.perLine)}/line)`,
      );
    }
    lines.push(`  Plan total: ${money(math.planTotal)}/mo`);
  } else {
    lines.push(
      `  Plan: ${money(math.planTotal)}/mo (${money(math.planPerLine)} per smartphone line)`,
    );
  }

  if (math.connectedMonthly > 0) {
    const connectedDetail = math.connectedLines
      .map((line) =>
        line.discounted
          ? `${line.label} ${money(line.billed)} (was ${money(line.standalone)})`
          : `${line.label} ${money(line.billed)}`,
      )
      .join(", ");
    lines.push(
      `  Connected devices: ${money(math.connectedMonthly)}/mo${
        math.connectedDiscountMonthly > 0
          ? ` (was ${money(math.connectedGrossMonthly)})`
          : ""
      } — ${connectedDetail}`,
    );
  }

  if (math.myPlanDiscountMonthly > 0) {
    lines.push(
      `  ${
        math.myPlanDiscount === "student"
          ? "Student discount"
          : "Those Who Serve"
      }: −${money(math.myPlanDiscountMonthly)}/mo`,
    );
  }

  if (math.autopayShortfallMonthly > 0) {
    lines.push(
      `  AutoPay (existing switch): +${money(math.autopayShortfallMonthly)}/mo ($5 vs $10 worksheet)`,
    );
  }

  if (state.perks.length) {
    lines.push(`  Perks: ${money(math.perksTotal)}/mo`);
  }

  if (math.verizonDeviceNetMonthly > 0) {
    lines.push(`  Device payments: ${money(math.verizonDeviceNetMonthly)}/mo`);
  }

  if (math.verizonOneMonthly > 0) {
    lines.push(`  Verizon One: ${money(math.verizonOneMonthly)}/mo`);
  } else if (math.homeInternet) {
    lines.push(
      `  Home internet: ${money(math.homeInternetMonthly)}/mo — ${math.homeInternet.name}`,
    );
  }

  lines.push(`  Verizon monthly: ${money(math.verizonMonthlyTotal)}`);

  if (
    math.bestBuyDeviceNetMonthly > 0 ||
    math.protectionTotal > 0 ||
    math.bestBuyOneTimeTotal > 0
  ) {
    lines.push("");
    lines.push("Best Buy:");
    if (math.bestBuyDeviceNetMonthly > 0) {
      lines.push(
        `  Phone financing: ${money(math.bestBuyDeviceNetMonthly)}/mo (${math.financingTermMonths} months)`,
      );
    }
    if (math.protectionTotal > 0) {
      const label =
        state.membership === "total"
          ? MEMBERSHIPS.total.name
          : (math.protection?.perDevice.map((p) => p.planName).join(", ") ??
            "Protection");
      lines.push(`  Protection: ${money(math.protectionTotal)}/mo — ${label}`);
    }
    if (math.bestBuyOneTimeTotal > 0) {
      lines.push(
        `  Phones (outright): ${money(math.bestBuyOneTimeTotal)} before tax`,
      );
    }
    lines.push(`  Best Buy monthly: ${money(math.bestBuyMonthlyTotal)}`);
  }

  for (const entry of state.devices) {
    const device = getDevice(entry.deviceId);
    if (!device) continue;
    lines.push(`${device.name}${deviceModeLabel(entry)}${tradeSuffix(entry)}`);
  }

  lines.push("");
  lines.push(`Combined monthly: ${money(math.monthlyTotal)}`);
  lines.push(
    `First bill: ${money(math.firstBillLow)} to ${money(math.firstBillHigh)} (partial cycle + next month${math.activationTotal > 0 ? ` + ${money(math.activationTotal)} fees` : ""})`,
  );
  lines.push(
    `${math.financingTermMonths}-month total: ${money(math.termTotal)}`,
  );

  if (math.savingsMonthly > 0) {
    lines.push("");
    lines.push(
      `Saving ${money(math.savingsMonthly)} a month — ${money(math.savingsAnnual)} a year`,
    );
    for (const line of math.savingsBreakdown) {
      lines.push(`  ${line.label}: ${money(line.monthly)}/mo`);
    }
  }

  const stack = engine.byDevice
    .flatMap((d) => d.bestStack)
    .filter((item) =>
      isPromoApplied(state.appliedPromos, item.deviceKey, item.promo.id),
    );
  if (stack.length) {
    const total = appliedFirmTotal(stack, state.appliedPromos);
    lines.push("");
    lines.push(`Promotions (${money(total)}):`);
    for (const item of stack) {
      const amount = item.promo.valuesPending
        ? "see OST"
        : `${item.value.isMaximum ? "up to " : ""}${money(item.value.amountOff)}`;
      lines.push(`  ${item.promo.title} — ${amount}`);
    }
  }

  if (math.caveats.length) {
    lines.push("");
    for (const caveat of math.caveats) lines.push(`* ${caveat}`);
  }

  lines.push("");
  lines.push("Estimate only. Not a contract.");

  return lines.join("\n");
}
