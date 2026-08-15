"use client";

import WageCompSplit from "@/components/WageCompSplit";
import {
  isInMonth,
  monthKey,
  quoteTakeHome,
} from "@/lib/quotes/units";
import { useSettings } from "@/lib/settings";
import type { SavedQuote } from "@/lib/quotes/store";

export default function HomePayStrip({
  quotes,
  repId,
}: {
  quotes: SavedQuote[];
  repId: string;
}) {
  const { settings } = useSettings();
  const today = new Date().toISOString().slice(0, 10);
  const thisMonth = monthKey(today);
  const commissionTakeHome = quotes
    .filter(
      (q) => isInMonth(q.createdAt, thisMonth) && q.outcome === "fulfilled",
    )
    .reduce((sum, q) => sum + quoteTakeHome(q, settings.withholdingRate), 0);

  return (
    <WageCompSplit
      repId={repId}
      commissionTakeHome={commissionTakeHome}
      compact
    />
  );
}
