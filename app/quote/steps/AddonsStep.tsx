"use client";

import { Callout, StepHeading } from "@/components/ui";
import {
  HOME_INTERNET,
  HOME_INTERNET_NOTE,
  MOBILE_HOME_DISCOUNT,
  MYPLAN_ACCOUNT_DISCOUNTS,
  PERKS,
  SIMPLICITY_DISCOUNTS,
  VERIZON_ONE_ID,
  myPlanAccountDiscountAmount,
  myPlanAccountDiscountAvailable,
  simplicityQualifiesForReducedRate,
  type MyPlanAccountDiscount,
} from "@/config/pricing";
import {
  APPLECARE_SERVICE_FEES,
  COVERAGE_MONTHS,
  MEMBERSHIPS,
  TOTAL_MEMBERSHIP_CAVEAT,
} from "@/config/protection";
import { getDevice } from "@/data/devices";
import { money } from "@/lib/quote/math";
import type { StepProps } from "@/lib/quote/stepProps";

/** The add-on sections only ever need these three. */
type SectionProps = Pick<StepProps, "state" | "dispatch" | "math">;

export default function AddonsStep({ state, dispatch, math }: StepProps) {
  const isSimplicity =
    state.planFamily === "simplicity" || state.planTier === "simplicity";

  return (
    <div className="grid gap-6">
      <StepHeading title="Anything else?" />

      {isSimplicity ? (
        <SimplicitySection {...{ state, dispatch, math }} />
      ) : (
        <MyPlanDiscountSection {...{ state, dispatch, math }} />
      )}

      <Perks {...{ state, dispatch, math }} />
      <Protection {...{ state, dispatch, math }} />
      <HomeInternet {...{ state, dispatch, math }} />
    </div>
  );
}

function MyPlanDiscountSection({ state, dispatch, math }: SectionProps) {
  const selected = state.myPlanDiscount;

  function setDiscount(next: MyPlanAccountDiscount) {
    dispatch({
      type: "set",
      patch: { myPlanDiscount: selected === next ? "none" : next },
    });
  }

  return (
    <section>
      <div className="mb-2 flex items-baseline justify-between">
        <h3 className="text-xs font-medium uppercase tracking-wider text-muted">
          Those Who Serve / Student
        </h3>
        {math.myPlanDiscountMonthly > 0 && (
          <span className="text-sm tabular-nums text-good">
            −{money(math.myPlanDiscountMonthly)}/mo
          </span>
        )}
      </div>
      <p className="mb-3 text-sm leading-relaxed text-muted">
        Account discount on myPlan by smartphone line count. Pick one — they do
        not stack.
      </p>
      <div className="grid gap-2">
        {MYPLAN_ACCOUNT_DISCOUNTS.map((option) => {
          const amount = myPlanAccountDiscountAmount(option.id, state.lines);
          const available = myPlanAccountDiscountAvailable(
            option.id,
            state.lines,
          );
          const isSelected = selected === option.id;
          return (
            <button
              key={option.id}
              type="button"
              disabled={!available && !isSelected}
              onClick={() => setDiscount(option.id)}
              aria-pressed={isSelected}
              className={`rounded-xl border p-3.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                isSelected
                  ? "border-accent bg-accent-soft/50"
                  : "border-border bg-surface hover:bg-surface-2"
              }`}
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-sm font-medium">{option.name}</span>
                <span className="shrink-0 text-sm tabular-nums text-good">
                  {available ? `−${money(amount)}/mo` : "N/A"}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                {available
                  ? option.detail
                  : option.id === "student"
                    ? "Student discount is only on 1–2 lines on this worksheet."
                    : option.detail}
              </p>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() =>
            dispatch({ type: "set", patch: { myPlanDiscount: "none" } })
          }
          aria-pressed={selected === "none"}
          className={`rounded-xl border p-3.5 text-left transition-colors ${
            selected === "none"
              ? "border-accent bg-accent-soft/50"
              : "border-border bg-surface hover:bg-surface-2"
          }`}
        >
          <span className="text-sm font-medium">No account discount</span>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            Customer does not qualify for Those Who Serve or Student.
          </p>
        </button>
      </div>
    </section>
  );
}

function SimplicitySection({ state, dispatch, math }: SectionProps) {
  const existingAccount =
    state.txnType === "aal" || state.txnType === "upgrade";
  const reduced = simplicityQualifiesForReducedRate(
    state.txnType,
    state.portIn,
    state.simplicityBillUploaded,
  );
  return (
    <section>
      <div className="mb-2 flex items-baseline justify-between">
        <h3 className="text-xs font-medium uppercase tracking-wider text-muted">
          Simplicity rate
        </h3>
        <span className="text-sm tabular-nums text-muted">
          {money(math.simplicityPerLine)}/line
        </span>
      </div>
      <p className="mb-3 text-sm leading-relaxed text-muted">
        {existingAccount
          ? "$45/line on upgrades and add-a-line."
          : reduced
            ? state.txnType === "pre-to-post"
              ? "Prepaid to postpaid — $30/line before add-on discounts."
              : state.portIn
                ? "Porting a number in — $30/line before add-on discounts."
                : "Previous bill uploaded — $30/line before add-on discounts."
            : "$45/line — port a number or confirm bill upload on the plan step for $30/line."}
      </p>
      <div className="grid gap-2">
        {SIMPLICITY_DISCOUNTS.map((discount) => {
          const selected = state.simplicityDiscounts.includes(discount.id);
          return (
            <button
              key={discount.id}
              type="button"
              onClick={() =>
                dispatch({ type: "toggleSimplicityDiscount", id: discount.id })
              }
              aria-pressed={selected}
              className={`rounded-xl border p-3.5 text-left transition-colors ${
                selected
                  ? "border-accent bg-accent-soft/50"
                  : "border-border bg-surface hover:bg-surface-2"
              }`}
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-sm font-medium">{discount.name}</span>
                <span className="shrink-0 text-sm tabular-nums text-good">
                  −{discount.percent}%
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                {discount.requirement}
              </p>
            </button>
          );
        })}
      </div>
      {math.simplicityDiscountMonthly > 0 && (
        <p className="mt-2 text-sm text-good">
          {money(math.simplicityDiscountMonthly)}/mo off across {state.lines}{" "}
          line{state.lines > 1 ? "s" : ""}.
        </p>
      )}
    </section>
  );
}

function Perks({ state, dispatch, math }: SectionProps) {
  return (
    <section>
      <div className="mb-2 flex items-baseline justify-between">
        <h3 className="text-xs font-medium uppercase tracking-wider text-muted">
          Perks
        </h3>
        {state.perks.length > 0 && (
          <span className="text-sm text-muted">
            {money(math.perksTotal)}/mo ·{" "}
            <span className="text-good">{money(math.perksSavings)} of value</span>
          </span>
        )}
      </div>
      <div className="grid gap-2">
        {PERKS.map((perk) => {
          const selected = state.perks.includes(perk.id);
          const upside = perk.savings - perk.price;
          return (
            <button
              key={perk.id}
              type="button"
              onClick={() => dispatch({ type: "togglePerk", id: perk.id })}
              aria-pressed={selected}
              className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                selected
                  ? "border-accent bg-accent-soft/50"
                  : "border-border bg-surface hover:bg-surface-2"
              }`}
            >
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">{perk.name}</span>
                {upside > 0 && (
                  <span className="text-xs text-good">
                    Saves {money(perk.savings)} for {money(perk.price)}
                  </span>
                )}
              </span>
              <span className="shrink-0 text-sm tabular-nums text-muted">
                {money(perk.price)}/mo
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function Protection({ state, dispatch, math }: SectionProps) {
  const comparison = math.protection;
  const anyApple = comparison?.perDevice.some((p) => p.kind === "applecare");

  return (
    <section>
      <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-muted">
        Protection
      </h3>

      {state.devices.length === 0 ? (
        <p className="text-sm text-muted">
          Add a device first and its protection option shows up here.
        </p>
      ) : (
        <>
          <p className="mb-3 text-xs text-muted">
            Optional — tap a device again to remove coverage.
          </p>
          <div className="mb-3 grid grid-cols-2 gap-1 rounded-xl bg-surface p-1">
            {(["basic", "complete"] as const).map((level) => (
              <button
                key={level}
                type="button"
                onClick={() =>
                  dispatch({ type: "set", patch: { protectionLevel: level } })
                }
                className={`rounded-lg py-2.5 text-sm font-medium transition-colors ${
                  state.protectionLevel === level
                    ? "bg-surface-2 text-foreground"
                    : "text-muted hover:text-foreground"
                }`}
              >
                {level === "basic" ? "Standard" : "Theft & loss / Complete"}
              </button>
            ))}
          </div>

          <div className="grid gap-2">
            {state.devices.map((entry) => {
              const device = getDevice(entry.deviceId);
              const plan = comparison?.perDevice.find(
                (p) => p.deviceId === entry.deviceId,
              );
              return (
                <button
                  key={entry.key}
                  type="button"
                  onClick={() =>
                    dispatch({
                      type: "patchDevice",
                      key: entry.key,
                      patch: { protect: !entry.protect },
                    })
                  }
                  aria-pressed={Boolean(entry.protect)}
                  className={`rounded-xl border p-3.5 text-left transition-colors ${
                    entry.protect
                      ? "border-accent bg-accent-soft/50"
                      : "border-border bg-surface hover:bg-surface-2"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="text-sm font-medium">
                          {device?.name}
                        </span>
                        {entry.protect && plan && (
                          <span className="shrink-0 text-sm tabular-nums">
                            {money(plan.monthly)}/mo
                          </span>
                        )}
                      </div>
                      {entry.protect && plan ? (
                        <p className="mt-1 text-xs text-muted">
                          {plan.planName} · {plan.detail}
                          {plan.assumed && (
                            <span className="text-warn"> Price assumed.</span>
                          )}
                        </p>
                      ) : (
                        <p className="mt-1 text-xs text-muted">
                          {entry.protect
                            ? "No price on this device, so no band could be worked out."
                            : "Not covered."}
                        </p>
                      )}
                    </div>
                    {entry.protect && (
                      <span
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border bg-surface-2 text-xs text-muted"
                        aria-hidden
                      >
                        ×
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {comparison && <MembershipCompare {...{ state, dispatch, math }} />}

          {anyApple && (
            <p className="mt-3 text-xs leading-relaxed text-muted">
              AppleCare+ service fees: {APPLECARE_SERVICE_FEES.join(", ")}.
            </p>
          )}
        </>
      )}
    </section>
  );
}

/**
 * The actual decision. One phone and the standalone plan wins comfortably; by
 * the second or third it flips, and a rep eyeballing it will get it wrong.
 */
function MembershipCompare({ state, dispatch, math }: SectionProps) {
  const c = math.protection;
  if (!c) return null;

  const totalWins = c.recommendation === "total";
  const gap = Math.abs(c.savingsWithTotal);

  const options = [
    {
      id: "none" as const,
      name: "Plans on their own",
      sub: `${money(c.standaloneMonthly)}/mo · ${money(c.standaloneTwoYear)} over ${COVERAGE_MONTHS} months`,
      best: !totalWins,
    },
    {
      id: "total" as const,
      name: MEMBERSHIPS.total.name,
      sub: `${money(MEMBERSHIPS.total.annual)}/yr · ${money(c.totalMembershipTwoYear)} over ${COVERAGE_MONTHS} months`,
      best: totalWins,
    },
  ];

  return (
    <div className="mt-3">
      <div className="grid gap-2">
        {options.map((option) => {
          const selected =
            option.id === "total"
              ? state.membership === "total"
              : state.membership !== "total";
          return (
            <button
              key={option.id}
              type="button"
              onClick={() =>
                dispatch({ type: "set", patch: { membership: option.id } })
              }
              aria-pressed={selected}
              className={`rounded-xl border p-3.5 text-left transition-colors ${
                selected
                  ? "border-accent bg-accent-soft/50"
                  : "border-border bg-surface hover:bg-surface-2"
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">{option.name}</span>
                {option.best && (
                  <span className="rounded-full bg-good/15 px-2 py-0.5 text-xs font-medium text-good">
                    cheaper by {money(gap)}
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs tabular-nums text-muted">{option.sub}</p>
            </button>
          );
        })}
      </div>

      {c.breakEvenDevices !== null && !totalWins && (
        <p className="mt-2 text-xs text-muted">
          Total starts winning at {c.breakEvenDevices} covered device
          {c.breakEvenDevices > 1 ? "s" : ""} on this order.
        </p>
      )}

      {state.membership === "total" && (
        <div className="mt-2">
          <Callout tone="warn" title="Say this out loud">
            {TOTAL_MEMBERSHIP_CAVEAT}
          </Callout>
        </div>
      )}
    </div>
  );
}

function HomeInternet({ state, dispatch, math }: SectionProps) {
  // #region agent log
  fetch("http://127.0.0.1:7277/ingest/ec6682ef-deb6-4df9-8409-ba3d8fd018d3", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Debug-Session-Id": "c87c26",
    },
    body: JSON.stringify({
      sessionId: "c87c26",
      runId: "post-fix",
      hypothesisId: "A",
      location: "AddonsStep.tsx:HomeInternet",
      message: "MOBILE_HOME_DISCOUNT resolved at runtime",
      data: {
        mobileHomeDiscount: MOBILE_HOME_DISCOUNT,
        nonBundleDiffs: HOME_INTERNET.filter((p) => !p.isBundle).map((p) => ({
          id: p.id,
          diff: p.standalone - p.withMobile,
        })),
      },
      timestamp: Date.now(),
    }),
  }).catch(() => {});
  // #endregion

  return (
    <section>
      <div className="mb-2 flex items-baseline justify-between">
        <h3 className="text-xs font-medium uppercase tracking-wider text-muted">
          Home internet
        </h3>
        <span className="text-sm text-muted">optional</span>
      </div>

      <div className="grid gap-2">
        {HOME_INTERNET.map((plan) => {
          const selected = state.homeInternet === plan.id;
          const isBundle = plan.isBundle;
          const price = isBundle
            ? plan.withMobile
            : state.lines > 0
              ? plan.withMobile
              : plan.standalone;
          return (
            <button
              key={plan.id}
              type="button"
              onClick={() =>
                dispatch({
                  type: "set",
                  patch: { homeInternet: selected ? "" : plan.id },
                })
              }
              aria-pressed={selected}
              className={`rounded-xl border p-3.5 text-left transition-colors ${
                selected
                  ? "border-accent bg-accent-soft/50"
                  : "border-border bg-surface hover:bg-surface-2"
              }`}
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-sm font-medium">{plan.name}</span>
                <span className="shrink-0 text-right tabular-nums">
                  <span className="text-sm font-semibold">{money(price)}</span>
                  <span className="text-xs text-muted">/mo</span>
                </span>
              </div>
              <p className="mt-1 text-xs text-muted">
                {plan.speeds} · {plan.priceLock}
                {!isBundle && state.lines > 0 && (
                  <>
                    {" · "}
                    <span className="text-good">
                      {money(MOBILE_HOME_DISCOUNT)} off with a mobile line
                    </span>
                  </>
                )}
              </p>
              {isBundle && (
                <p className="mt-1 text-xs text-good">
                  Simplicity line + home internet · taxes & fees included
                </p>
              )}
            </button>
          );
        })}
      </div>

      {math.verizonOneMonthly > 0 && (
        <div className="mt-2">
          <Callout title="Verizon One">
            {money(math.verizonOneMonthly)}/mo with Auto Pay — one Simplicity
            line and home internet on one bill.
            {state.lines > 1 &&
              ` Additional lines at ${money(math.simplicityPerLine)}/line.`}
          </Callout>
        </div>
      )}

      {math.homeInternet && math.homeInternet.id !== VERIZON_ONE_ID && (
        <div className="mt-2">
          <Callout title={math.homeInternet.name}>
            {math.homeInternet.highlights.join(" · ")}. {HOME_INTERNET_NOTE}
          </Callout>
        </div>
      )}
    </section>
  );
}
