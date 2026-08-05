import { describe, expect, it } from "vitest";
import { quoteReducer } from "@/lib/quote/state";
import {
  planCredits,
  qualifyChips,
  showsTradeColumns,
  tradeTierChart,
} from "@/lib/smartPromo/detailModel";
import {
  categoriesForPromo,
  getSmartPitch,
  rankSmartPitches,
} from "@/lib/smartPromo/ranker";
import { PROMOS } from "@/data/promos";

const AS_OF = "2026-08-05";

describe("SmartPitchRanker", () => {
  it("ranks active pitches with highest firm value first", () => {
    const pitches = rankSmartPitches("all", AS_OF);
    expect(pitches.length).toBeGreaterThan(0);

    for (let i = 1; i < pitches.length; i += 1) {
      expect(pitches[i - 1].firmSortValue).toBeGreaterThanOrEqual(
        pitches[i].firmSortValue,
      );
    }
  });

  it("filters by study category", () => {
    const trades = rankSmartPitches("tradeIns", AS_OF);
    expect(trades.length).toBeGreaterThan(0);
    for (const pitch of trades) {
      expect(pitch.categories).toContain("tradeIns");
    }
  });

  it("tags trade and switcher categories from promo metadata", () => {
    const trade = PROMOS.find((p) => p.category === "trade");
    expect(trade).toBeTruthy();
    if (!trade) return;
    expect(categoriesForPromo(trade)).toContain("tradeIns");
  });

  it("seeds a quote state that keeps the pitched promo applied", () => {
    const pitch = rankSmartPitches("all", AS_OF)[0];
    expect(pitch).toBeTruthy();
    expect(pitch.seedState.appliedPromos.length).toBeGreaterThan(0);
    expect(pitch.seedState.devices.length).toBeGreaterThan(0);

    const seeded = quoteReducer(pitch.seedState, {
      type: "seedFromPitch",
      state: pitch.seedState,
    });
    expect(seeded.appliedPromos.some((k) => k.includes(pitch.id))).toBe(true);
  });

  it("looks up a pitch by id", () => {
    const first = rankSmartPitches("all", AS_OF)[0];
    const found = getSmartPitch(first.id, AS_OF);
    expect(found?.id).toBe(first.id);
    expect(found?.promo.title).toBe(first.promo.title);
  });
});

describe("SmartPitchDetailModel", () => {
  it("builds qualify chips and credit rows for a trade pitch", () => {
    const pitch =
      rankSmartPitches("tradeIns", AS_OF)[0] ??
      rankSmartPitches("all", AS_OF)[0];
    expect(pitch).toBeTruthy();

    const chips = qualifyChips(pitch.promo);
    expect(chips.length).toBeGreaterThan(0);

    const buyId =
      pitch.seedState.devices.find((d) => d.key.startsWith("pitch:"))
        ?.deviceId ?? pitch.seedState.devices[0]?.deviceId;
    expect(buyId).toBeTruthy();
    if (!buyId) return;

    const rows = planCredits(pitch.promo, buyId, AS_OF);
    if (showsTradeColumns(pitch.promo)) {
      expect(rows.some((r) => r.tier1 || r.tier2)).toBe(true);
    }

    if (pitch.promo.requires.tier1List) {
      const chart = tradeTierChart(pitch.promo);
      expect(chart).toBeTruthy();
      expect(
        (chart?.tier1Groups.length ?? 0) + (chart?.tier2Groups.length ?? 0),
      ).toBeGreaterThan(0);
    }
  });
});
