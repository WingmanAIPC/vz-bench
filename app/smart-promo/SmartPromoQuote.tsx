"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { endingBadge, pitchValueLabel } from "@/lib/smartPromo/format";
import { rankSmartPitches } from "@/lib/smartPromo/ranker";
import {
  SMART_PITCH_CATEGORIES,
  SMART_PITCH_CATEGORY_LABELS,
  type SmartPitch,
  type SmartPitchCategory,
} from "@/lib/smartPromo/types";

export default function SmartPromoQuote({ asOf }: { asOf: string }) {
  const [filter, setFilter] = useState<SmartPitchCategory>("all");

  const pitches = useMemo(
    () => rankSmartPitches(filter, asOf),
    [filter, asOf],
  );

  return (
    <div>
      <p className="mb-4 text-sm leading-relaxed text-muted">
        Ranked pitches for studying high-value offers. Tap a pitch for credits
        by plan, qualifying phones, and trade tiers.
      </p>

      <div className="-mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-1">
        {SMART_PITCH_CATEGORIES.map((category) => {
          const selected = filter === category;
          return (
            <button
              key={category}
              type="button"
              onClick={() => setFilter(category)}
              className={`shrink-0 rounded-full border px-3 py-2 text-sm transition-colors ${
                selected
                  ? "border-accent bg-accent-soft/60 text-accent"
                  : "border-border bg-surface text-muted hover:text-foreground"
              }`}
            >
              {SMART_PITCH_CATEGORY_LABELS[category]}
            </button>
          );
        })}
      </div>

      {pitches.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted">
          Nothing matches this filter.
        </p>
      ) : (
        <>
          <p className="mb-3 text-xs font-medium uppercase tracking-wider text-muted">
            {pitches.length} pitch{pitches.length === 1 ? "" : "es"} · highest
            value first
          </p>
          <div className="grid gap-3">
            {pitches.map((pitch) => (
              <PitchCard key={pitch.id} pitch={pitch} asOf={asOf} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function PitchCard({ pitch, asOf }: { pitch: SmartPitch; asOf: string }) {
  const ending = endingBadge(pitch.promo.effectiveThrough, asOf);
  const value = pitchValueLabel(pitch);

  return (
    <Link
      href={`/smart-promo/${pitch.id}`}
      className="block rounded-2xl border border-border bg-surface p-3.5 transition-colors hover:bg-surface-2"
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold leading-snug">{pitch.promo.title}</p>
          <p className="mt-1 text-xs text-muted">
            OST {pitch.promo.ost} · {pitch.deviceName}
          </p>
          {pitch.categories.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {pitch.categories.slice(0, 3).map((category) => (
                <span
                  key={category}
                  className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-muted"
                >
                  {SMART_PITCH_CATEGORY_LABELS[category]}
                </span>
              ))}
              {pitch.categories.length > 3 && (
                <span className="text-[11px] text-muted">
                  +{pitch.categories.length - 3}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <span
            className={`text-xs font-semibold ${
              pitch.valuesPending ? "text-warn" : "text-good"
            }`}
          >
            {value}
          </span>
          {ending ? (
            <span
              className={`rounded-full px-2 py-1 text-[11px] font-medium ${
                ending.tone === "good"
                  ? "bg-good/15 text-good"
                  : ending.tone === "warn"
                    ? "bg-warn/15 text-warn"
                    : "bg-accent/15 text-accent"
              }`}
            >
              {ending.label}
            </span>
          ) : pitch.valuesPending ? (
            <span className="rounded-full bg-warn/15 px-2 py-1 text-[11px] font-medium text-warn">
              no amounts
            </span>
          ) : null}
          <span className="text-xs text-muted" aria-hidden>
            ›
          </span>
        </div>
      </div>
    </Link>
  );
}
