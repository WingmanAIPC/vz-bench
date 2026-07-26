"use client";

import { useMemo, useState } from "react";
import { StepHeading } from "@/components/ui";
import { PERKS, PLAN_LABELS } from "@/config/pricing";
import { MEMBERSHIPS } from "@/config/protection";
import { getDevice } from "@/data/devices";
import { getTradeDevice } from "@/data/tradeTiers";
import { money } from "@/lib/quote/math";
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

export default function ResultStep({ state, engine, math, asOf }: StepProps) {
  const [copied, setCopied] = useState(false);

  const tape = useMemo(
    () => buildTape(state, engine, math),
    [state, engine, math],
  );

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(tape);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const savingsVsCurrent =
    state.currentBill && state.currentBill > 0
      ? state.currentBill - math.monthlyTotal
      : null;

  return (
    <div className="grid gap-4">
      <StepHeading
        title="The numbers"
        hint="Monthly, first bill, and what it comes to over 36 months."
      />

      <div className="rounded-2xl border border-border bg-surface p-5">
        <Row label={PLAN_LABELS[state.planTier]} value={money(math.planTotal)}>
          {math.verizonOneMonthly > 0
            ? "Included in Verizon One below"
            : `${state.lines} line${state.lines > 1 ? "s" : ""} at ${money(math.planPerLine)} each`}
        </Row>

        {state.perks.length > 0 && (
          <Row label="Perks" value={money(math.perksTotal)}>
            {PERKS.filter((p) => state.perks.includes(p.id))
              .map((p) => p.name)
              .join(", ")}
          </Row>
        )}

        {state.devices.length > 0 && (
          <Row
            label="Device payments"
            value={money(math.deviceNetMonthly)}
            strike={
              math.creditMonthly > 0 ? money(math.deviceGrossMonthly) : undefined
            }
          >
            {math.creditMonthly > 0
              ? `${money(math.deviceGrossMonthly)} less ${money(math.creditMonthly)} in monthly credits`
              : "Before any credits"}
            {math.devicesMissingRetail > 0 &&
              ` · ${math.devicesMissingRetail} missing a retail price`}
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
          <span className="font-semibold">Monthly</span>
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

      <div className="grid grid-cols-2 gap-3">
        <Stat
          label="First bill"
          value={`${money(math.firstBillLow)}–${money(math.firstBillHigh)}`}
          detail={`Includes ${money(math.activationTotal)} in activation`}
        />
        <Stat
          label="36 months"
          value={money(math.thirtySixMonthTotal)}
          detail="After one-time credits"
        />
      </div>

      {(engine.total > 0 || math.oneTimeCredits > 0 || engine.upTo > 0) && (
        <div className="rounded-2xl border border-good/30 bg-good/5 p-5">
          <p className="mb-3 text-sm font-semibold text-good">
            {money(engine.total)} in promotions
          </p>
          <div className="grid gap-2">
            {engine.byDevice
              .flatMap((d) => d.bestStack)
              .map((item) => (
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
        {copied ? "Copied" : "Copy as text"}
      </button>

      <SaveQuote state={state} engine={engine} math={math} asOf={asOf} />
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

  lines.push(`${PLAN_LABELS[state.planTier]} — ${state.lines} line${state.lines > 1 ? "s" : ""}`);
  lines.push(`Plan: ${money(math.planTotal)}/mo (${money(math.planPerLine)} per line)`);

  if (state.perks.length) {
    lines.push(`Perks: ${money(math.perksTotal)}/mo`);
  }

  for (const entry of state.devices) {
    const device = getDevice(entry.deviceId);
    if (!device) continue;
    lines.push(`${device.name}${tradeSuffix(entry)}`);
  }

  if (state.devices.length) {
    lines.push(`Device payments: ${money(math.deviceNetMonthly)}/mo`);
  }

  if (math.protectionTotal > 0) {
    const label =
      state.membership === "total"
        ? MEMBERSHIPS.total.name
        : (math.protection?.perDevice.map((p) => p.planName).join(", ") ??
          "Protection");
    lines.push(`Protection: ${money(math.protectionTotal)}/mo — ${label}`);
  }

  if (math.verizonOneMonthly > 0) {
    lines.push(
      `Verizon One: ${money(math.verizonOneMonthly)}/mo — Simplicity + home internet`,
    );
  } else if (math.homeInternet) {
    lines.push(
      `Home internet: ${money(math.homeInternetMonthly)}/mo — ${math.homeInternet.name}`,
    );
  }

  lines.push("");
  lines.push(`Monthly: ${money(math.monthlyTotal)}`);
  lines.push(`First bill: ${money(math.firstBillLow)}–${money(math.firstBillHigh)}`);
  lines.push(`36-month total: ${money(math.thirtySixMonthTotal)}`);

  if (math.savingsMonthly > 0) {
    lines.push("");
    lines.push(
      `Saving ${money(math.savingsMonthly)} a month — ${money(math.savingsAnnual)} a year`,
    );
    for (const line of math.savingsBreakdown) {
      lines.push(`  ${line.label}: ${money(line.monthly)}/mo`);
    }
  }

  const stack = engine.byDevice.flatMap((d) => d.bestStack);
  if (stack.length) {
    lines.push("");
    lines.push(`Promotions (${money(engine.total)}):`);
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
