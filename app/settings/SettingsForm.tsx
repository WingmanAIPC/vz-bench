"use client";

import { Callout } from "@/components/ui";
import { COMP_PRE_TAX, COMP_RATES_CONFIRMED, UNIT_LABELS, takeHome } from "@/config/comp";
import type { PromoView } from "@/lib/promoView";
import { money } from "@/lib/quote/math";
import { useSettings } from "@/lib/settings";

export interface StorageStatusProps {
  kind: "ready" | "needs-secret-key" | "not-configured";
  connected: boolean;
  savedQuotes: number | null;
  message: string;
}

export default function SettingsForm({
  needsReview,
  storage,
}: {
  needsReview: PromoView[];
  storage: StorageStatusProps;
}) {
  const { settings, update, toggleConfirmed } = useSettings();

  return (
    <div className="grid gap-6">
      <section>
        <h2 className="mb-1 text-sm font-semibold uppercase tracking-wider text-muted">
          Prices the guide doesn&apos;t carry
        </h2>
        <p className="mb-3 text-sm leading-relaxed text-muted">
          These are assumptions until you confirm them. Anything unconfirmed is
          footnoted on every quote tape.
        </p>

        <div className="grid gap-3">
          <NumberField
            label="Activation fee, per line"
            value={settings.activationPerLine}
            onChange={(activationPerLine) => update({ activationPerLine })}
            confirmed={settings.confirmed.includes("activationPerLine")}
            onConfirm={() => toggleConfirmed("activationPerLine")}
          />
          <NumberField
            label="Upgrade fee"
            value={settings.upgradeFee}
            onChange={(upgradeFee) => update({ upgradeFee })}
            confirmed={settings.confirmed.includes("upgradeFee")}
            onConfirm={() => toggleConfirmed("upgradeFee")}
          />
        </div>

        <div className="mt-3">
          <Callout title="Protection is priced, and it isn't Verizon's">
            AppleCare+, Geek Squad and the Best Buy memberships come from the
            Customer Recommendation Worksheet, so there is nothing to set here.
            Verizon Mobile Protect is not quoted at all.
          </Callout>
        </div>
      </section>

      <section>
        <h2 className="mb-1 text-sm font-semibold uppercase tracking-wider text-muted">
          Withholding
        </h2>
        <p className="mb-3 text-sm leading-relaxed text-muted">
          Used by the commission screen, which is not built yet.
        </p>

        <div className="rounded-2xl border border-border bg-surface p-4">
          <div className="mb-3 flex items-baseline justify-between">
            <span className="font-medium">Estimated withholding</span>
            <span className="text-lg font-semibold tabular-nums">
              {Math.round(settings.withholdingRate * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={50}
            step={0.5}
            value={settings.withholdingRate * 100}
            onChange={(event) =>
              update({ withholdingRate: Number(event.target.value) / 100 })
            }
            className="w-full accent-[var(--accent)]"
          />
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Roughly 22% federal supplemental, 7.65% FICA, ~3% Ohio, ~2% local.
            After two pay periods you can replace this with the real number:
            divide what landed by what you earned.
          </p>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            This is <strong className="text-foreground">withholding</strong>, not
            tax owed. The 22% federal supplemental rate is a flat withholding
            rule rather than a bracket, so some may come back at filing or more
            may be due. Not tax advice.
          </p>
        </div>
      </section>

      <section>
        <h2 className="mb-1 text-sm font-semibold uppercase tracking-wider text-muted">
          Commission rates
        </h2>
        <div className="rounded-2xl border border-border bg-surface p-4">
          <div className="grid gap-1.5">
            {(Object.keys(COMP_PRE_TAX) as (keyof typeof COMP_PRE_TAX)[]).map(
              (unit) => (
                <div
                  key={unit}
                  className="flex items-baseline justify-between text-sm"
                >
                  <span className="text-muted">{UNIT_LABELS[unit]}</span>
                  <span className="tabular-nums">
                    {money(COMP_PRE_TAX[unit])}
                  </span>
                </div>
              ),
            )}
          </div>
          <div className="mt-3 border-t border-border pt-3 text-sm text-muted">
            10 new lines would be {money(COMP_PRE_TAX["smartphone-new"] * 10)}{" "}
            pre-tax, about{" "}
            {money(
              takeHome(COMP_PRE_TAX["smartphone-new"] * 10, settings.withholdingRate),
            )}{" "}
            take-home.
          </div>
          {!COMP_RATES_CONFIRMED && (
            <p className="mt-3 text-sm leading-relaxed text-warn">
              These rates are unconfirmed. A second figure set had tablet and
              watch at $20 each, which changes attach strategy a lot — at $5 a
              watch is a rounding error, at $20 it is worth chasing. Nothing in
              the app shows a payout until this is settled.
            </p>
          )}
        </div>
      </section>

      <section>
        <h2 className="mb-1 text-sm font-semibold uppercase tracking-wider text-muted">
          Promos needing review
        </h2>
        <p className="mb-3 text-sm leading-relaxed text-muted">
          {needsReview.length} of the encoded offers came from a source that was
          not fully legible.
        </p>
        <div className="grid gap-2">
          {needsReview.map((promo) => (
            <div
              key={promo.id}
              className="rounded-xl border border-border bg-surface px-4 py-3"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="text-sm font-medium">{promo.title}</span>
                <span className="shrink-0 rounded-full bg-warn/15 px-2 py-0.5 text-xs text-warn">
                  {promo.valuesPending ? "no amounts" : "unverified"}
                </span>
              </div>
              <p className="mt-1 text-xs text-muted">
                OST {promo.ost}
                {promo.source ? ` · ${promo.source}` : ""}
              </p>
            </div>
          ))}
        </div>
      </section>

      <StorageStatus storage={storage} />
    </div>
  );
}

/**
 * States what is actually true of this deployment. "Connect Supabase" as
 * standing advice is useless once someone has half-connected it — the useful
 * thing is naming the one variable that is missing.
 */
function StorageStatus({ storage }: { storage: StorageStatusProps }) {
  if (storage.connected) {
    return (
      <Callout tone="good" title="Saved quotes are on">
        {storage.message}
        {storage.savedQuotes !== null && (
          <>
            {" "}
            {storage.savedQuotes} quote
            {storage.savedQuotes === 1 ? "" : "s"} stored so far. Settings above
            still live on this device only.
          </>
        )}
      </Callout>
    );
  }

  if (storage.kind === "needs-secret-key") {
    return (
      <Callout tone="warn" title="Supabase is half-configured">
        {storage.message} Quotes stay on this device until then.
      </Callout>
    );
  }

  if (storage.kind === "ready") {
    return (
      <Callout tone="warn" title="Supabase is not answering">
        {storage.message}
      </Callout>
    );
  }

  return (
    <Callout title="Where this data lives">
      {storage.message} Add SUPABASE_URL and SUPABASE_SECRET_KEY to sync quotes
      between your phone and your laptop.
    </Callout>
  );
}

function NumberField({
  label,
  value,
  onChange,
  confirmed,
  onConfirm,
  hint,
}: {
  label: string;
  value: number;
  onChange: (next: number) => void;
  confirmed: boolean;
  onConfirm: () => void;
  hint?: string;
}) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-4">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium">{label}</span>
        <span className="flex items-center gap-1.5 rounded-xl border border-border px-3 py-2">
          <span className="text-muted">$</span>
          <input
            type="number"
            inputMode="decimal"
            value={Number.isFinite(value) ? value : ""}
            onChange={(event) => onChange(Number(event.target.value) || 0)}
            className="w-20 bg-transparent text-right outline-none"
          />
        </span>
      </div>
      {hint && <p className="mt-2 text-sm leading-relaxed text-muted">{hint}</p>}
      <button
        type="button"
        onClick={onConfirm}
        className={`mt-3 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
          confirmed
            ? "bg-good/15 text-good"
            : "bg-surface-2 text-muted hover:text-foreground"
        }`}
      >
        {confirmed ? "✓ Confirmed" : "Mark confirmed"}
      </button>
    </div>
  );
}
