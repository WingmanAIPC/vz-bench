"use client";

import { Callout, StepHeading, Stepper } from "@/components/ui";
import { PERKS, PROTECTION, VHI } from "@/config/pricing";
import { money } from "@/lib/quote/math";
import type { StepProps } from "@/lib/quote/stepProps";

export default function AddonsStep({ state, dispatch, math }: StepProps) {
  return (
    <div className="grid gap-4">
      <StepHeading
        title="Anything else?"
        hint="Perks are priced against what the services cost retail, which is the easiest close in the guide."
      />

      <section>
        <div className="mb-2 flex items-baseline justify-between">
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted">
            Perks
          </h3>
          {state.perks.length > 0 && (
            <span className="text-sm text-muted">
              {money(math.perksTotal)}/mo ·{" "}
              <span className="text-good">
                {money(math.perksSavings)} of value
              </span>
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

      <section>
        <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-muted">
          Protection
        </h3>
        <Stepper
          label="Devices protected"
          value={state.protectionCount}
          min={0}
          max={Math.max(1, state.devices.length)}
          onChange={(protectionCount) =>
            dispatch({ type: "set", patch: { protectionCount } })
          }
        />
        {state.protectionCount > 0 && math.protectionTotal === 0 && (
          <div className="mt-2">
            <Callout tone="warn" title="Protection has no price set">
              {PROTECTION.why} Until then it adds nothing to the monthly figure,
              so the quote is low by whatever protection actually costs.
            </Callout>
          </div>
        )}
        {math.protectionTotal > 0 && (
          <p className="mt-2 text-sm text-muted">
            {money(math.protectionTotal)}/mo across {state.protectionCount}{" "}
            device{state.protectionCount > 1 ? "s" : ""}.
          </p>
        )}
      </section>

      {!VHI.verified && (
        <Callout title="Home internet is not modelled">
          {VHI.why}
        </Callout>
      )}
    </div>
  );
}
