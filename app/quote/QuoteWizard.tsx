"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { runEngine } from "@/lib/engine";
import { useQuoteDraft } from "@/lib/quote/draftStore";
import { computeQuote, money } from "@/lib/quote/math";
import { useSettings } from "@/lib/settings";
import { STEPS, toQuoteContext, type StepId } from "@/lib/quote/state";
import AddonsStep from "./steps/AddonsStep";
import DevicesStep from "./steps/DevicesStep";
import PlanStep from "./steps/PlanStep";
import PromosStep from "./steps/PromosStep";
import ResultStep from "./steps/ResultStep";
import WhoStep from "./steps/WhoStep";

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
  const asOf = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const engine = useMemo(
    () => runEngine(toQuoteContext(state, asOf)),
    [state, asOf],
  );
  const math = useMemo(
    () => computeQuote(state, engine, settings),
    [state, engine, settings],
  );

  const goto = (index: number) => {
    const target = STEPS[Math.min(STEPS.length - 1, Math.max(0, index))];
    router.push(`/quote?s=${target.id}`, { scroll: true });
  };

  const shared = { state, dispatch, engine, math, asOf };

  return (
    <div className="pb-40">
      <ol className="mb-5 flex gap-1.5" aria-label="Progress">
        {STEPS.map((s, index) => (
          <li key={s.id} className="flex-1">
            <button
              type="button"
              onClick={() => goto(index)}
              className="w-full text-left"
              aria-current={index === stepIndex ? "step" : undefined}
            >
              <span
                className={`block h-1 rounded-full transition-colors ${
                  index <= stepIndex ? "bg-accent" : "bg-border"
                }`}
              />
              <span
                className={`mt-1.5 block text-[11px] ${
                  index === stepIndex ? "text-foreground" : "text-muted"
                }`}
              >
                {s.label}
              </span>
            </button>
          </li>
        ))}
      </ol>

      {step.id === "who" && <WhoStep {...shared} />}
      {step.id === "plan" && <PlanStep {...shared} />}
      {step.id === "devices" && <DevicesStep {...shared} />}
      {step.id === "promos" && <PromosStep {...shared} />}
      {step.id === "addons" && <AddonsStep {...shared} />}
      {step.id === "result" && <ResultStep {...shared} />}

      <div className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 backdrop-blur">
        <div className="mx-auto w-full max-w-3xl px-4 py-3">
          <div className="mb-2.5 flex items-baseline justify-between gap-3 text-sm">
            <span className="text-muted">
              {state.lines} line{state.lines > 1 ? "s" : ""} ·{" "}
              {state.devices.length} device
              {state.devices.length === 1 ? "" : "s"}
            </span>
            <span className="font-semibold tabular-nums">
              {money(math.monthlyTotal)}
              <span className="font-normal text-muted">/mo</span>
              {engine.total > 0 && (
                <span className="ml-2 text-good">
                  −{money(engine.total)} credits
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
            <button
              type="button"
              onClick={() => goto(stepIndex + 1)}
              disabled={stepIndex === STEPS.length - 1}
              className="flex-1 rounded-xl bg-accent px-5 py-3.5 text-sm font-semibold text-white transition-opacity active:opacity-80 disabled:opacity-30"
            >
              {stepIndex === STEPS.length - 2 ? "See the numbers" : "Next"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
