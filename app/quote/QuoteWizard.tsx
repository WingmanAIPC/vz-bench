"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { runEngine } from "@/lib/engine";
import { useQuoteDraft } from "@/lib/quote/draftStore";
import { computeQuote, money } from "@/lib/quote/math";
import { useSettings } from "@/lib/settings";
import { appliedFirmTotal } from "@/lib/quote/promoApply";
import { STEPS, connectedKindOf, deviceRole, isPlaceholderDevice, toQuoteContext, type QuoteState, type StepId } from "@/lib/quote/state";
import AddonsStep from "./steps/AddonsStep";
import DevicesStep from "./steps/DevicesStep";
import PlanStep from "./steps/PlanStep";
import PromosStep from "./steps/PromosStep";
import ResultStep from "./steps/ResultStep";
import WhoStep from "./steps/WhoStep";

function nextBlockedReason(
  stepId: StepId,
  state: QuoteState,
): string | null {
  if (stepId === "plan") {
    const tablets = state.devices.filter(
      (d) => deviceRole(d) === "connected" && connectedKindOf(d) === "tablet",
    );
    if (tablets.length < state.tabletLines) {
      return "Finish assigning each tablet line.";
    }
    for (const tablet of tablets) {
      if (tablet.intent !== "byod" && tablet.intent !== "upgrade") {
        return "Choose BYOD or Buying for each tablet line.";
      }
    }

    const watches = state.devices.filter(
      (d) => deviceRole(d) === "connected" && connectedKindOf(d) === "watch",
    );
    if (watches.length < state.watchLines) {
      return "Finish assigning each watch line.";
    }
    for (const watch of watches) {
      if (watch.intent !== "byod" && watch.intent !== "upgrade") {
        return "Choose BYOD or Buying for each watch line.";
      }
    }
    return null;
  }

  if (stepId !== "devices") return null;

  const phoneLines = state.devices.filter((d) => deviceRole(d) === "line");
  if (phoneLines.length < state.lines) {
    return "Finish each smartphone line before continuing.";
  }

  for (const line of phoneLines) {
    if (!line.currentDeviceId && !line.currentPhoneLabel) {
      return "Pick the current phone on every line.";
    }
    if (!line.intent) {
      return "Choose BYOD, keep, or upgrade on every line.";
    }
    if (
      line.intent === "upgrade" &&
      (!line.deviceId || line.deviceId === "customer-phone")
    ) {
      return "Pick the new phone for each upgrade line.";
    }
  }

  const tablets = state.devices.filter(
    (d) => deviceRole(d) === "connected" && connectedKindOf(d) === "tablet",
  );
  if (tablets.length < state.tabletLines) {
    return "Finish each tablet line before continuing.";
  }
  for (const tablet of tablets) {
    if (tablet.intent !== "byod" && tablet.intent !== "upgrade") {
      return "Choose BYOD or Buying for each tablet line.";
    }
    if (
      tablet.intent === "upgrade" &&
      (!tablet.deviceId || tablet.deviceId === "customer-tablet")
    ) {
      return "Pick a tablet model for each buying line.";
    }
  }

  const watches = state.devices.filter(
    (d) => deviceRole(d) === "connected" && connectedKindOf(d) === "watch",
  );
  if (watches.length < state.watchLines) {
    return "Finish each watch line before continuing.";
  }
  for (const watch of watches) {
    if (watch.intent !== "byod" && watch.intent !== "upgrade") {
      return "Choose BYOD or Buying for each watch line.";
    }
    if (
      watch.intent === "upgrade" &&
      (!watch.deviceId || watch.deviceId === "customer-watch")
    ) {
      return "Pick a watch model for each buying line.";
    }
  }

  return null;
}

export default function QuoteWizard() {
  const router = useRouter();
  const params = useSearchParams();

  const requested = params.get("s") as StepId | null;
  const stepIndex = Math.max(
    0,
    STEPS.findIndex((s) => s.id === requested),
  );
  const step = STEPS[stepIndex];

  const [state, dispatch] = useQuoteDraft();
  const { settings } = useSettings();
  const [warn, setWarn] = useState<string | null>(null);
  const asOf = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const engine = useMemo(
    () => runEngine(toQuoteContext(state, asOf)),
    [state, asOf],
  );
  const math = useMemo(
    () => computeQuote(state, engine, settings),
    [state, engine, settings],
  );
  const appliedCredits = useMemo(
    () =>
      appliedFirmTotal(
        engine.byDevice.flatMap((d) => d.bestStack),
        state.appliedPromos,
      ),
    [engine, state.appliedPromos],
  );

  const goto = (index: number) => {
    const target = STEPS[Math.min(STEPS.length - 1, Math.max(0, index))];
    setWarn(null);
    router.push(`/quote?s=${target.id}`, { scroll: true });
  };

  const goNext = () => {
    const blocked = nextBlockedReason(step.id, state);
    if (blocked) {
      setWarn(blocked);
      return;
    }
    goto(stepIndex + 1);
  };

  const startNew = () => {
    dispatch({ type: "reset" });
    router.push("/quote?s=who", { scroll: true });
  };

  const shared = { state, dispatch, engine, math, asOf };

  return (
    <div className="pb-40">
      <ol className="mb-5 flex gap-1.5" aria-label="Progress">
        {STEPS.map((s, index) => {
          const done = index < stepIndex;
          const current = index === stepIndex;
          return (
            <li key={s.id} className="flex-1">
              <button
                type="button"
                onClick={() => goto(index)}
                className="w-full text-left"
                aria-current={current ? "step" : undefined}
                aria-label={`Step ${index + 1}: ${s.label}${done ? ", completed" : ""}`}
              >
                <span className="relative block h-1.5 overflow-hidden rounded-full bg-border">
                  <span
                    className={`absolute inset-y-0 left-0 rounded-full transition-all ${
                      done || current ? "bg-accent" : "bg-transparent"
                    } ${done ? "w-full" : current ? "w-1/2" : "w-0"}`}
                  />
                </span>
                <span
                  className={`mt-1.5 flex items-center gap-1 text-[11px] ${
                    current
                      ? "font-medium text-foreground"
                      : done
                        ? "text-muted"
                        : "text-muted/70"
                  }`}
                >
                  {done && (
                    <span className="text-good" aria-hidden>
                      ✓
                    </span>
                  )}
                  {s.label}
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      <p className="mb-4 text-xs font-medium uppercase tracking-wider text-muted">
        Step {stepIndex + 1} of {STEPS.length} — {step.label}
      </p>

      <div key={step.id} className="step-fade">
        {step.id === "who" && <WhoStep {...shared} />}
        {step.id === "plan" && <PlanStep {...shared} />}
        {step.id === "devices" && <DevicesStep {...shared} />}
        {step.id === "promos" && <PromosStep {...shared} />}
        {step.id === "addons" && <AddonsStep {...shared} />}
        {step.id === "result" && (
          <ResultStep {...shared} onStartNew={startNew} />
        )}
      </div>

      <div className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 backdrop-blur">
        <div className="mx-auto w-full max-w-3xl px-4 py-3">
          {warn && (
            <p className="mb-2 text-sm text-warn" role="alert">
              {warn}
            </p>
          )}
          <div className="mb-2.5 flex items-baseline justify-between gap-3 text-sm">
            <span className="text-muted">
              {state.lines} phone
              {state.tabletLines > 0
                ? ` · ${state.tabletLines} tablet`
                : ""}
              {state.watchLines > 0 ? ` · ${state.watchLines} watch` : ""}
              {" · "}
              {state.devices.filter((d) => !isPlaceholderDevice(d.deviceId)).length} device
              {state.devices.filter((d) => !isPlaceholderDevice(d.deviceId)).length === 1
                ? ""
                : "s"}
            </span>
            <span className="font-semibold tabular-nums">
              {money(math.monthlyTotal)}
              <span className="font-normal text-muted">/mo</span>
              {appliedCredits > 0 && (
                <span className="ml-2 text-good">
                  −{money(appliedCredits)} credits
                </span>
              )}
            </span>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => goto(stepIndex - 1)}
              disabled={stepIndex === 0}
              className="rounded-xl border border-border px-5 py-3.5 text-sm font-medium transition-colors active:bg-surface-2 disabled:opacity-30"
            >
              Back
            </button>
            {stepIndex === STEPS.length - 1 ? (
              <button
                type="button"
                onClick={startNew}
                className="flex-1 rounded-xl border border-border px-5 py-3.5 text-sm font-semibold transition-colors active:bg-surface-2"
              >
                Start new quote
              </button>
            ) : (
              <button
                type="button"
                onClick={goNext}
                className="flex-1 rounded-xl bg-accent px-5 py-3.5 text-sm font-semibold text-white transition-opacity active:opacity-80"
              >
                {stepIndex === STEPS.length - 2 ? "See the numbers" : "Next"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
