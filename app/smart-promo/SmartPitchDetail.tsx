"use client";

import { useRouter } from "next/navigation";
import {
  useMemo,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import { planLabel } from "@/lib/engine/evaluate";
import { dispatchDraft } from "@/lib/quote/draftStore";
import { money } from "@/lib/quote/math";
import {
  brandLabel,
  defaultExpandedBrandKeys,
  kindLabel,
  phonesByBrand,
  planCredits,
  qualifyChips,
  qualifyingBuyPhones,
  showsTradeColumns,
  tradeRequiredNote,
  tradeTierChart,
  type PlanCreditCell,
  type TradeTierChart,
  type TradeTierGroup,
} from "@/lib/smartPromo/detailModel";
import { endingBadge, formatDollars, pitchHeadlineValue } from "@/lib/smartPromo/format";
import { getSmartPitch } from "@/lib/smartPromo/ranker";
import {
  SMART_PITCH_CATEGORY_LABELS,
  type SmartPitch,
} from "@/lib/smartPromo/types";

export default function SmartPitchDetail({
  promoId,
  asOf,
}: {
  promoId: string;
  asOf: string;
}) {
  const router = useRouter();
  const pitch = useMemo(() => getSmartPitch(promoId, asOf), [promoId, asOf]);

  if (!pitch) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-6 text-center">
        <p className="text-sm text-muted">
          This pitch is expired or no longer ranks.
        </p>
        <button
          type="button"
          onClick={() => router.push("/smart-promo")}
          className="mt-4 text-sm font-medium text-accent"
        >
          Back to Smart Promo Quote
        </button>
      </div>
    );
  }

  return <PitchDetailBody pitch={pitch} asOf={asOf} />;
}

function PitchDetailBody({ pitch, asOf }: { pitch: SmartPitch; asOf: string }) {
  const router = useRouter();
  const [expanded, setExpanded] = useState(() => defaultExpandedBrandKeys());

  const buyDeviceId = useMemo(() => {
    const pitched = pitch.seedState.devices.find(
      (d) =>
        d.key.startsWith("pitch:") &&
        !d.key.includes("basket") &&
        !d.key.includes("line"),
    );
    return (
      pitched?.deviceId ??
      pitch.seedState.devices[0]?.deviceId ??
      "iphone-17-pro"
    );
  }, [pitch]);

  const creditRows = useMemo(
    () => planCredits(pitch.promo, buyDeviceId, asOf),
    [pitch.promo, buyDeviceId, asOf],
  );
  const showTrade = showsTradeColumns(pitch.promo);
  const buyPhones = useMemo(
    () => qualifyingBuyPhones(pitch.promo),
    [pitch.promo],
  );
  const chart = useMemo(() => tradeTierChart(pitch.promo), [pitch.promo]);
  const tradeNote = tradeRequiredNote(pitch.promo);
  const chips = qualifyChips(pitch.promo);
  const ending = endingBadge(pitch.promo.effectiveThrough, asOf);

  const startQuote = () => {
    dispatchDraft({ type: "seedFromPitch", state: pitch.seedState });
    router.push("/quote");
  };

  return (
    <div className="pb-28">
      <section className="relative overflow-hidden rounded-2xl border border-accent/25 bg-surface p-[18px]">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(238,0,0,0.18),_transparent_55%)]"
        />
        <div className="relative">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-semibold leading-snug">
                {pitch.promo.title}
              </h2>
              <p className="mt-1 text-xs font-medium text-muted">
                OST {pitch.promo.ost}
              </p>
            </div>
            {ending && (
              <span
                className={`shrink-0 rounded-full px-2 py-1 text-[11px] font-medium ${
                  ending.tone === "good"
                    ? "bg-good/15 text-good"
                    : ending.tone === "warn"
                      ? "bg-warn/15 text-warn"
                      : "bg-accent/15 text-accent"
                }`}
              >
                {ending.label}
              </span>
            )}
          </div>

          <p
            className={`mt-3 text-[34px] font-bold leading-none tracking-tight ${
              pitch.valuesPending ? "text-warn" : "text-good"
            }`}
          >
            {pitchHeadlineValue(pitch)}
          </p>
          <p className="mt-1 text-sm text-muted">{kindLabel(pitch.valueKind)}</p>
          <p className="mt-0.5 text-xs text-muted">
            Best case · {pitch.deviceName}
          </p>

          {pitch.categories.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {pitch.categories.map((category) => (
                <span
                  key={category}
                  className="rounded-full bg-accent-soft/50 px-2 py-1 text-[11px] font-medium text-accent"
                >
                  {SMART_PITCH_CATEGORY_LABELS[category]}
                </span>
              ))}
            </div>
          )}
        </div>
      </section>

      {chips.length > 0 && (
        <section className="mt-5">
          <SectionTitle>Must qualify</SectionTitle>
          <div className="mt-2.5 grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-2">
            {chips.map((chip) => (
              <div
                key={chip}
                className="rounded-[10px] border border-border bg-surface px-2.5 py-2 text-xs font-medium"
              >
                {chip}
              </div>
            ))}
          </div>
        </section>
      )}

      {creditRows.length > 0 && (
        <section className="mt-5">
          <SectionTitle>Credit by plan</SectionTitle>
          <p className="mt-1 text-xs text-muted">
            {showTrade
              ? `Amounts for ${pitch.deviceName} · Tier 1 vs Tier 2 trade`
              : `Amounts for ${pitch.deviceName}`}
          </p>
          <div className="mt-2.5 overflow-hidden rounded-2xl border border-border bg-surface">
            <div className="grid grid-cols-3 gap-2 px-3.5 py-2.5 text-xs font-semibold text-muted">
              <span>Plan</span>
              {showTrade ? (
                <>
                  <span className="text-center">Tier 1</span>
                  <span className="text-center">Tier 2</span>
                </>
              ) : (
                <span className="col-span-2 text-center">Credit</span>
              )}
            </div>
            <div className="border-t border-border" />
            {creditRows.map((row, index) => (
              <div key={row.plan}>
                {index > 0 && (
                  <div className="border-t border-border/60" />
                )}
                <div className="grid grid-cols-3 items-start gap-2 px-3.5 py-3">
                  <span className="text-sm font-semibold">
                    {planLabel(row.plan)}
                  </span>
                  {showTrade ? (
                    <>
                      <CreditCell cell={row.tier1} />
                      <CreditCell cell={row.tier2} />
                    </>
                  ) : (
                    <div className="col-span-2">
                      <CreditCell cell={row.noTrade} />
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {buyPhones.length > 0 && (
        <section className="mt-5">
          <SectionTitle>Phones that qualify</SectionTitle>
          <div className="mt-2.5 space-y-4">
            {phonesByBrand(buyPhones).map(([brand, phones]) => (
              <div key={brand}>
                <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted">
                  {brandLabel(brand)}
                </p>
                <div className="space-y-2">
                  {phones.map((phone) => (
                    <div
                      key={phone.id}
                      className="flex items-center justify-between rounded-[10px] bg-surface px-3.5 py-2.5"
                    >
                      <span className="text-sm">{phone.name}</span>
                      {phone.retail != null && (
                        <span className="text-xs text-muted">
                          {money(phone.retail)}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {chart ? (
        <TradeChartSection
          chart={chart}
          expanded={expanded}
          setExpanded={setExpanded}
        />
      ) : tradeNote ? (
        <section className="mt-5">
          <SectionTitle>Trade-in</SectionTitle>
          <p className="mt-2 rounded-xl border border-border bg-surface p-3.5 text-sm text-muted">
            {tradeNote}
          </p>
        </section>
      ) : null}

      {pitch.stackCompanionTitles.length > 0 && (
        <section className="mt-5">
          <SectionTitle>Also stacks in this seed</SectionTitle>
          <div className="mt-2 rounded-xl border border-border bg-surface p-3.5">
            <ul className="space-y-1.5 text-sm text-muted">
              {pitch.stackCompanionTitles.map((title) => (
                <li key={title}>· {title}</li>
              ))}
            </ul>
            <p className="mt-3 text-sm font-semibold text-good">
              Stack firm total · {formatDollars(pitch.stackFirmTotal)}
            </p>
          </div>
        </section>
      )}

      {pitch.promo.requires.notes?.length ? (
        <section className="mt-5">
          <SectionTitle>Notes to confirm</SectionTitle>
          <div className="mt-2 space-y-2 rounded-xl border border-warn/25 bg-warn/10 p-3.5">
            {pitch.promo.requires.notes.map((note) => (
              <p key={note} className="text-xs leading-relaxed text-warn">
                ⚠ {note}
              </p>
            ))}
          </div>
        </section>
      ) : null}

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background/95 backdrop-blur">
        <div className="mx-auto max-w-3xl px-4 py-4">
          <button
            type="button"
            onClick={startQuote}
            className="w-full rounded-xl bg-accent py-3.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
          >
            Start quote with this pitch
          </button>
        </div>
      </div>
    </div>
  );
}

function TradeChartSection({
  chart,
  expanded,
  setExpanded,
}: {
  chart: TradeTierChart;
  expanded: Set<string>;
  setExpanded: Dispatch<SetStateAction<Set<string>>>;
}) {
  return (
    <section className="mt-5">
      <SectionTitle>Trade-in tiers</SectionTitle>
      {chart.listLabel && (
        <p className="mt-1 text-xs text-muted">{chart.listLabel}</p>
      )}
      <div className="mt-3 space-y-4">
        <TradeTierBlock
          title="Tier 1"
          groups={chart.tier1Groups}
          accent="good"
          expanded={expanded}
          setExpanded={setExpanded}
        />
        <TradeTierBlock
          title="Tier 2"
          groups={chart.tier2Groups}
          accent="warn"
          expanded={expanded}
          setExpanded={setExpanded}
        />
      </div>
    </section>
  );
}

function TradeTierBlock({
  title,
  groups,
  accent,
  expanded,
  setExpanded,
}: {
  title: string;
  groups: TradeTierGroup[];
  accent: "good" | "warn";
  expanded: Set<string>;
  setExpanded: Dispatch<SetStateAction<Set<string>>>;
}) {
  const count = groups.reduce((sum, g) => sum + g.devices.length, 0);
  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <span
          className={`h-2 w-2 rounded-full ${
            accent === "good" ? "bg-good" : "bg-warn"
          }`}
        />
        <span className="text-sm font-semibold">{title}</span>
        <span className="text-xs text-muted">· {count} phones</span>
      </div>
      <div className="space-y-2">
        {groups.map((group) => {
          const key = `${title}-${group.brand}`;
          const open = expanded.has(key);
          return (
            <div
              key={key}
              className="rounded-xl border border-border bg-surface"
            >
              <button
                type="button"
                onClick={() =>
                  setExpanded((current) => {
                    const next = new Set(current);
                    if (next.has(key)) next.delete(key);
                    else next.add(key);
                    return next;
                  })
                }
                className="flex w-full items-center justify-between px-3 py-3 text-left"
              >
                <span className="text-sm font-medium">
                  {brandLabel(group.brand)} · {group.devices.length}
                </span>
                <span className="text-xs text-muted">{open ? "−" : "+"}</span>
              </button>
              {open && (
                <div className="space-y-1 border-t border-border px-3 py-2">
                  {group.devices.map((device) => (
                    <p key={device.id} className="text-xs text-muted">
                      {device.name}
                    </p>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CreditCell({ cell }: { cell: PlanCreditCell | null }) {
  if (!cell) {
    return <span className="block text-center text-sm text-muted">—</span>;
  }
  return (
    <div className="text-center">
      <p className="text-sm font-semibold text-good">
        {cell.value.isMaximum
          ? `Up to ${formatDollars(cell.value.amountOff)}`
          : formatDollars(cell.value.amountOff)}
      </p>
      {cell.monthly != null && (
        <p className="text-[11px] text-muted">
          {formatDollars(cell.monthly)}/mo
        </p>
      )}
    </div>
  );
}

function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h3 className="text-xs font-medium uppercase tracking-wider text-muted">
      {children}
    </h3>
  );
}
