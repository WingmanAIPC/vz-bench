"use client";

import { useEffect, useState } from "react";
import { wageSnapshotForRep, type WageSnapshot } from "@/config/wage";
import { money } from "@/lib/quote/math";
import { useSettings } from "@/lib/settings";

export default function WageCompSplit({
  repId,
  commissionTakeHome,
  compact = false,
}: {
  repId: string;
  commissionTakeHome: number;
  compact?: boolean;
}) {
  const { settings } = useSettings();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const wage = wageSnapshotForRep(repId, now, settings.withholdingRate);
  const hourly = wage?.takeHomeMonth ?? 0;
  const combined = hourly + commissionTakeHome;
  const withholdingPercent = Math.round(settings.withholdingRate * 100);
  const pad = compact ? "p-3" : "p-4";
  const valueClass = compact
    ? "text-lg font-semibold tracking-tight tabular-nums"
    : "text-2xl font-semibold tracking-tight tabular-nums";

  return (
    <div className="grid gap-2.5">
      <div className="grid grid-cols-2 gap-2.5">
        <PayCard
          label="Hourly take-home"
          value={money(hourly)}
          detail={hourlyDetail(wage)}
          pad={pad}
          valueClass={valueClass}
        />
        <PayCard
          label="Commission take-home"
          value={money(commissionTakeHome)}
          detail="Fulfilled quotes"
          pad={pad}
          valueClass={valueClass}
        />
      </div>

      <div
        className={`flex items-end justify-between gap-3 rounded-2xl border border-accent/30 bg-accent-soft/35 ${pad}`}
      >
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted">
            Combined take-home
          </p>
          <p className={valueClass}>{money(combined)}</p>
        </div>
        {wage ? <ClockStatus wage={wage} /> : null}
      </div>

      <p className="text-xs leading-relaxed text-muted">
        Hourly uses your schedule at {withholdingPercent}% withholding.
        Commission is from fulfilled quotes this month.
      </p>
    </div>
  );
}

function hourlyDetail(wage: WageSnapshot | null): string {
  if (!wage) return "No schedule";
  const hours = wage.hoursMonth;
  const hourText =
    hours === Math.floor(hours) ? `${hours}h` : `${hours.toFixed(1)}h`;
  return `${hourText} this month · ${money(wage.hourlyRate)}/hr`;
}

function ClockStatus({ wage }: { wage: WageSnapshot }) {
  if (wage.onTheClock) {
    return (
      <div className="text-right">
        <p className="text-sm font-semibold text-good">On the clock</p>
        <p className="text-xs text-muted">{money(wage.takeHomeToday)} today</p>
      </div>
    );
  }
  if (wage.shiftLabel && wage.hoursToday === 0) {
    return (
      <div className="text-right">
        <p className="text-sm font-medium text-muted">Off the clock</p>
        <p className="text-xs text-muted">{wage.shiftLabel}</p>
      </div>
    );
  }
  if (wage.hoursToday > 0) {
    return (
      <div className="text-right">
        <p className="text-sm font-medium text-muted">Shift done</p>
        <p className="text-xs text-muted">{money(wage.takeHomeToday)} today</p>
      </div>
    );
  }
  return (
    <div className="text-right">
      <p className="text-sm font-medium text-muted">Off today</p>
    </div>
  );
}

function PayCard({
  label,
  value,
  detail,
  pad,
  valueClass,
}: {
  label: string;
  value: string;
  detail: string;
  pad: string;
  valueClass: string;
}) {
  return (
    <div className={`rounded-2xl border border-border bg-surface ${pad}`}>
      <p className="text-xs font-medium uppercase tracking-wider text-muted">
        {label}
      </p>
      <p className={`mt-1 ${valueClass}`}>{value}</p>
      <p className="mt-0.5 text-xs leading-relaxed text-muted">{detail}</p>
    </div>
  );
}
