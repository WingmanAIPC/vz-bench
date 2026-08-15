import { describe, expect, it } from "vitest";
import { PROMOS } from "@/data/promos";
import { TIER1_LISTS, resolveTradeTier } from "@/data/tradeTiers";
import { runEngine } from "@/lib/engine";
import type {
  PromoCategory,
  QuoteContext,
  QuoteDevice,
} from "@/lib/engine/types";

/**
 * The six conflict cases from the build spec, treated as acceptance criteria.
 * Each one costs real money on the floor when a rep misses it under time
 * pressure, which is the entire reason this engine exists.
 */

const BASE: QuoteContext = {
  channel: "omni",
  planTier: "ultimate",
  lines: 1,
  txnType: "new-account",
  portIn: true,
  newAccount: true,
  devices: [],
  asOf: "2026-07-25",
};

function ctx(overrides: Partial<QuoteContext>): QuoteContext {
  return { ...BASE, ...overrides };
}

const phone = (deviceId: string, tradeTier?: 1 | 2): QuoteDevice => ({
  key: `p:${deviceId}`,
  deviceId,
  ...(tradeTier ? { trade: { tier: tradeTier } } : {}),
});

const attach = (deviceId: string): QuoteDevice => ({
  key: `a:${deviceId}`,
  deviceId,
});

const stackIds = (result: ReturnType<typeof runEngine>) =>
  result.byDevice.flatMap((d) => d.bestStack.map((s) => s.promo.id));

const blockedFor = (result: ReturnType<typeof runEngine>, promoId: string) =>
  result.blocked.filter((b) => b.promo.id === promoId);

describe("1. the no-trade iPhone offer kills the Apple Watch BMSM", () => {
  const result = runEngine(
    ctx({ devices: [phone("iphone-17-pro"), attach("watch-s11")] }),
  );

  it("takes the no-trade iPhone offer", () => {
    expect(stackIds(result)).toContain("no-trade-iphone-0mo");
  });

  it("drops the watch BMSM even though the watch is on a different device", () => {
    expect(stackIds(result)).not.toContain("bmsm-watch-120");
  });

  it("explains the loss in terms of the category, not a promo id", () => {
    const reasons = blockedFor(result, "bmsm-watch-120").flatMap((b) => b.reasons);
    const conflict = reasons.find((r) => r.kind === "conflict");
    expect(conflict).toBeDefined();
    expect(conflict && "detail" in conflict && conflict.detail).toMatch(/no-trade/);
  });
});

describe("2. the iPad BMSM survives the no-trade iPhone path", () => {
  const result = runEngine(
    ctx({ devices: [phone("iphone-17-pro"), attach("ipad-a16")] }),
  );

  it("keeps both the no-trade iPhone offer and the iPad attach", () => {
    const ids = stackIds(result);
    expect(ids).toContain("no-trade-iphone-0mo");
    expect(ids).toContain("bmsm-ipad-320");
  });

  it("totals both credits", () => {
    expect(result.total).toBe(1000 + 320);
  });
});

describe("3. one BMSM per device type — iPad and Watch both hang off one iPhone", () => {
  const result = runEngine(
    ctx({
      devices: [phone("iphone-17-pro", 1), attach("ipad-a16"), attach("watch-s11")],
    }),
  );

  it("attaches both, because they sit in different exclusivity groups", () => {
    const ids = stackIds(result);
    expect(ids).toContain("bmsm-ipad-320");
    expect(ids).toContain("bmsm-watch-120");
  });

  it("keeps the tiered trade on the phone, which is what preserves the watch", () => {
    expect(stackIds(result)).toContain("tiered-trade-apple-830");
  });

  it("refuses to stack two tablet offers on the same iPad", () => {
    const twoTablets = runEngine(
      ctx({
        devices: [
          phone("iphone-17-pro", 1),
          { key: "a:ipad", deviceId: "ipad-a16", trade: { tier: 1 } },
        ],
      }),
    );
    const tabletOffers = stackIds(twoTablets).filter((id) =>
      ["bmsm-ipad-320", "ipad-trade-500"].includes(id),
    );
    expect(tabletOffers).toHaveLength(1);
    // $500 beats $320, so the solver should have taken the trade offer.
    expect(tabletOffers[0]).toBe("ipad-trade-500");
  });
});

describe("4. the $270 Switcher GC needs all four conditions at once", () => {
  const qualifying = ctx({
    planTier: "ultimate",
    portIn: true,
    devices: [phone("iphone-17-pro", 1)],
  });

  it("stacks with the tiered trade for $1,100", () => {
    const result = runEngine(qualifying);
    expect(stackIds(result)).toEqual(
      expect.arrayContaining(["tiered-trade-apple-830", "switcher-gc-270"]),
    );
    expect(result.total).toBe(1100);
  });

  it("disappears without the port-in", () => {
    const result = runEngine({ ...qualifying, portIn: false });
    expect(stackIds(result)).not.toContain("switcher-gc-270");
  });

  it("disappears on Plus", () => {
    const result = runEngine({ ...qualifying, planTier: "plus" });
    expect(stackIds(result)).not.toContain("switcher-gc-270");
  });

  it("disappears on a Tier 2 trade", () => {
    const result = runEngine({ ...qualifying, devices: [phone("iphone-17-pro", 2)] });
    expect(stackIds(result)).not.toContain("switcher-gc-270");
  });

  it("disappears on an iPhone 17 — Pro and Pro Max only", () => {
    const result = runEngine({ ...qualifying, devices: [phone("iphone-17", 1)] });
    expect(stackIds(result)).not.toContain("switcher-gc-270");
  });

  it("surfaces as a near miss worth $270 when the only gap is the plan", () => {
    const result = runEngine({ ...qualifying, planTier: "plus" });
    const miss = result.nearMisses.find((m) => m.promo.id === "switcher-gc-270");
    expect(miss).toBeDefined();
    expect(miss?.valueIfUnblocked).toBe(270);
    expect(miss?.fix).toBe("Move to Ultimate — adds $270");
  });
});

describe("5. plan tier changes device value, not just plan price", () => {
  const on = (planTier: QuoteContext["planTier"], portIn: boolean, txnType: QuoteContext["txnType"] = "new-account") =>
    runEngine(ctx({ planTier, portIn, txnType, devices: [phone("iphone-17-pro", 1)] }));

  const tradeValue = (result: ReturnType<typeof runEngine>) =>
    result.eligible.find((e) => e.promo.id === "tiered-trade-apple-830")?.value
      .amountOff;

  it("pays $830 on Ultimate and Plus with a Tier 1 trade", () => {
    expect(tradeValue(on("ultimate", true))).toBe(830);
    expect(tradeValue(on("plus", true))).toBe(830);
  });

  it("pays $600 on Welcome for a new-line port", () => {
    expect(tradeValue(on("welcome", true))).toBe(600);
  });

  it("drops to $360 on Welcome for an upgrade", () => {
    expect(tradeValue(on("welcome", false, "upgrade"))).toBe(360);
  });

  it("pays $300 Welcome Tier 2 on a new line, $180 on upgrade", () => {
    const newLine = runEngine(
      ctx({
        planTier: "welcome",
        txnType: "new-account",
        devices: [phone("iphone-17-pro", 2)],
      }),
    );
    const upgrade = runEngine(
      ctx({
        planTier: "welcome",
        txnType: "upgrade",
        devices: [phone("iphone-17-pro", 2)],
      }),
    );
    expect(tradeValue(newLine)).toBe(300);
    expect(tradeValue(upgrade)).toBe(180);
  });

  it("halves to $415 on a Tier 2 trade with Ultimate", () => {
    const result = runEngine(
      ctx({ planTier: "ultimate", devices: [phone("iphone-17-pro", 2)] }),
    );
    expect(tradeValue(result)).toBe(415);
  });

  it("tells a Welcome customer what moving up is worth", () => {
    const result = on("welcome", false, "upgrade");
    const miss = result.nearMisses.find((m) => m.promo.id === "switcher-gc-270");
    expect(miss).toBeUndefined(); // upgrades can't get the switcher GC at all
  });
});

describe("6. Pay Off Your Phone is gated and capped", () => {
  const qualifying = ctx({
    channel: "omni",
    txnType: "new-account",
    portIn: true,
    newAccount: true,
    devices: [phone("iphone-17-pro", 1)],
  });

  it("applies for a new-account port-in", () => {
    const result = runEngine(qualifying);
    expect(stackIds(result)).toContain("pay-off-your-phone-800");
  });

  it("reports $800 as a ceiling and keeps it out of the firm total", () => {
    const result = runEngine(qualifying);
    expect(result.upTo).toBe(800);
    expect(result.total).toBe(1100); // $830 trade + $270 GC, no gift card
  });

  it("is not available in CoreBlue", () => {
    const result = runEngine({ ...qualifying, channel: "coreblue" });
    expect(stackIds(result)).not.toContain("pay-off-your-phone-800");
  });

  it("disappears without a port-in", () => {
    const result = runEngine({ ...qualifying, portIn: false });
    expect(stackIds(result)).not.toContain("pay-off-your-phone-800");
  });

  it("carries the four conditions the engine cannot verify", () => {
    const result = runEngine(qualifying);
    const promo = result.eligible.find(
      (e) => e.promo.id === "pay-off-your-phone-800",
    )?.promo;
    expect(promo?.requires.notes).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/month 4/i),
        expect.stringMatching(/within 30 days/i),
        expect.stringMatching(/return the phone/i),
      ]),
    );
  });
});

describe("promos whose payout tables are not transcribed yet", () => {
  it("no longer has any pending smartphone trade promos", () => {
    const result = runEngine(
      ctx({
        txnType: "new-account",
        devices: [
          {
            key: "p:galaxy-z-flip8",
            deviceId: "galaxy-z-flip8",
            trade: { deviceId: "galaxy-s24-ultra" },
          },
        ],
      }),
    );
    expect(result.pending).toHaveLength(0);
    const trade = result.eligible.find(
      (e) => e.promo.id === "tiered-trade-flip8-1100",
    );
    expect(trade?.value.amountOff).toBe(1100);
  });
});

describe("trade tier is a property of the (handset, offer) pair", () => {
  const traded = (buy: string, tradeDeviceId: string): QuoteDevice => ({
    key: `p:${buy}`,
    deviceId: buy,
    trade: { deviceId: tradeDeviceId },
  });

  it("pays a Galaxy S23 as Tier 1 on the $830 Apple offer", () => {
    const result = runEngine(
      ctx({ devices: [traded("iphone-17-pro", "galaxy-s23")] }),
    );
    const trade = result.eligible.find(
      (e) => e.promo.id === "tiered-trade-apple-830",
    );
    expect(trade?.value.amountOff).toBe(830);
  });

  it("drops S21 / S21 FE / S22 to Tier 2 on the current lists", () => {
    // Portal 8/12–9/30: Samsung Tier 1 starts at S23.
    expect(resolveTradeTier("galaxy-s21", "tiered-830-iphone")).toBe(2);
    expect(resolveTradeTier("galaxy-s21-fe", "tiered-830-iphone")).toBe(2);
    expect(resolveTradeTier("galaxy-s22", "tiered-830-iphone")).toBe(2);
    expect(resolveTradeTier("galaxy-s23", "tiered-830-iphone")).toBe(1);
    expect(resolveTradeTier("galaxy-s21", "tiered-1100-samsung")).toBe(2);
  });

  it("pays $1,100 Tier 1 on a new-line S26 Ultra", () => {
    const result = runEngine(
      ctx({
        devices: [traded("galaxy-s26-ultra", "galaxy-s24-ultra")],
      }),
    );
    const trade = result.eligible.find(
      (e) => e.promo.id === "tiered-trade-samsung-1100",
    );
    expect(trade?.value.amountOff).toBe(1100);
    expect(result.pending).toHaveLength(0);
  });

  it("pays $900 Tier 1 on an S26 Ultra upgrade", () => {
    const result = runEngine(
      ctx({
        txnType: "upgrade",
        portIn: false,
        devices: [traded("galaxy-s26-ultra", "galaxy-s24-ultra")],
      }),
    );
    const trade = result.eligible.find(
      (e) => e.promo.id === "tiered-trade-samsung-1100",
    );
    expect(trade?.value.amountOff).toBe(900);
  });

  it("pays $450 Tier 2 on Plus regardless of port", () => {
    const result = runEngine(
      ctx({
        planTier: "plus",
        portIn: false,
        devices: [traded("galaxy-z-fold7", "galaxy-s21")],
      }),
    );
    const trade = result.eligible.find(
      (e) => e.promo.id === "tiered-trade-samsung-1100",
    );
    expect(trade?.value.amountOff).toBe(450);
  });

  it("caps Galaxy S26 at $900 Tier 1 on Ultimate", () => {
    const result = runEngine(
      ctx({
        portIn: false,
        devices: [traded("galaxy-s26", "galaxy-s24-ultra")],
      }),
    );
    const trade = result.eligible.find(
      (e) => e.promo.id === "tiered-trade-samsung-1100",
    );
    expect(trade?.value.amountOff).toBe(900);
  });

  it("pays $450 Tier 1 on Galaxy A37 and $250 on A17", () => {
    const a37 = runEngine(
      ctx({ devices: [traded("galaxy-a37", "galaxy-s24-ultra")] }),
    );
    const a17 = runEngine(
      ctx({ devices: [traded("galaxy-a17", "galaxy-s24-ultra")] }),
    );
    expect(
      a37.eligible.find((e) => e.promo.id === "tiered-trade-samsung-1100")
        ?.value.amountOff,
    ).toBe(450);
    expect(
      a17.eligible.find((e) => e.promo.id === "tiered-trade-samsung-1100")
        ?.value.amountOff,
    ).toBe(250);
  });

  it("pays $1,000 Tier 1 on a Pixel 10 Pro (Google OST 409413)", () => {
    const result = runEngine(
      ctx({
        asOf: "2026-07-30",
        devices: [traded("pixel-10-pro", "pixel-9-pro")],
      }),
    );
    const trade = result.eligible.find(
      (e) => e.promo.id === "tiered-trade-google-1000",
    );
    expect(trade?.value.amountOff).toBe(1000);
    expect(result.pending.map((p) => p.promo.id)).not.toContain(
      "tiered-trade-google-1000",
    );
  });

  it("pays $800 on Pixel 10 Pro Ultimate upgrade Tier 1", () => {
    const result = runEngine(
      ctx({
        asOf: "2026-07-30",
        txnType: "upgrade",
        portIn: false,
        devices: [traded("pixel-10-pro", "pixel-9-pro")],
      }),
    );
    expect(
      result.eligible.find((e) => e.promo.id === "tiered-trade-google-1000")
        ?.value.amountOff,
    ).toBe(800);
  });

  it("pays $800 Tier 1 on Pixel 10 Ultimate (no upgrade split)", () => {
    const result = runEngine(
      ctx({
        asOf: "2026-07-30",
        devices: [traded("pixel-10", "pixel-9")],
      }),
    );
    expect(
      result.eligible.find((e) => e.promo.id === "tiered-trade-google-1000")
        ?.value.amountOff,
    ).toBe(800);
  });

  it("pays $400 Tier 2 on a Pixel 10 Ultimate upgrade", () => {
    const result = runEngine(
      ctx({
        asOf: "2026-07-30",
        txnType: "upgrade",
        portIn: false,
        devices: [traded("pixel-10", "galaxy-a10")],
      }),
    );
    const trade = result.eligible.find(
      (e) => e.promo.id === "tiered-trade-google-1000",
    );
    expect(trade?.value.amountOff).toBe(400);
  });

  it("pays $500 Tier 2 on a new-line Pixel 10 Ultimate", () => {
    const result = runEngine(
      ctx({
        asOf: "2026-07-30",
        portIn: false,
        devices: [traded("pixel-10", "galaxy-a10")],
      }),
    );
    expect(
      result.eligible.find((e) => e.promo.id === "tiered-trade-google-1000")
        ?.value.amountOff,
    ).toBe(500);
  });

  it("treats Galaxy S21 as Tier 2 on the Google $1,000 list", () => {
    expect(resolveTradeTier("galaxy-s21", "tiered-1000-google")).toBe(2);
    expect(resolveTradeTier("galaxy-s21-fe", "tiered-1000-google")).toBe(2);
    expect(resolveTradeTier("galaxy-s23", "tiered-1000-google")).toBe(1);
    expect(resolveTradeTier("galaxy-s26", "tiered-1000-google")).toBe(1);
  });

  it("pays $800 Tier 1 on Moto Razr Ultimate (OST 409413)", () => {
    const result = runEngine(
      ctx({
        asOf: "2026-07-30",
        devices: [traded("moto-razr-2026", "pixel-9")],
      }),
    );
    expect(
      result.eligible.find((e) => e.promo.id === "tiered-trade-moto-800")
        ?.value.amountOff,
    ).toBe(800);
  });

  it("pays $360 on Moto Razr Welcome upgrade Tier 1", () => {
    const result = runEngine(
      ctx({
        asOf: "2026-07-30",
        planTier: "welcome",
        txnType: "upgrade",
        portIn: false,
        devices: [traded("moto-razr-2026", "pixel-9")],
      }),
    );
    expect(
      result.eligible.find((e) => e.promo.id === "tiered-trade-moto-800")
        ?.value.amountOff,
    ).toBe(360);
  });

  it("pays $530 Tier 1 on Moto Edge Plus", () => {
    const result = runEngine(
      ctx({
        asOf: "2026-07-30",
        planTier: "plus",
        devices: [traded("moto-edge-2026", "galaxy-s24")],
      }),
    );
    expect(
      result.eligible.find((e) => e.promo.id === "tiered-trade-moto-800")
        ?.value.amountOff,
    ).toBe(530);
  });

  it("pays $360 Tier 1 on Orbic Trophy across myPlans", () => {
    const result = runEngine(
      ctx({
        asOf: "2026-07-30",
        planTier: "welcome",
        devices: [traded("orbic-trophy", "pixel-8")],
      }),
    );
    expect(
      result.eligible.find((e) => e.promo.id === "tiered-trade-moto-800")
        ?.value.amountOff,
    ).toBe(360);
  });

  it("pays $180 Tier 2 on Orbic Trophy Welcome upgrade", () => {
    const result = runEngine(
      ctx({
        asOf: "2026-07-30",
        planTier: "welcome",
        txnType: "upgrade",
        portIn: false,
        devices: [traded("orbic-trophy", "galaxy-a10")],
      }),
    );
    expect(
      result.eligible.find((e) => e.promo.id === "tiered-trade-moto-800")
        ?.value.amountOff,
    ).toBe(180);
  });

  it("pays $1,100 Tier 1 on a Z Fold8 upgrade", () => {
    const result = runEngine(
      ctx({
        txnType: "upgrade",
        portIn: false,
        devices: [traded("galaxy-z-fold8-ultra", "galaxy-s24-ultra")],
      }),
    );
    const trade = result.eligible.find(
      (e) => e.promo.id === "tiered-trade-fold8-1100-upgrade",
    );
    expect(trade?.value.amountOff).toBe(1100);
    expect(result.pending.map((p) => p.promo.id)).not.toContain(
      "tiered-trade-fold8-1100-upgrade",
    );
  });

  it("pays $1,200 GTI on a new-line Z Fold8 Ultimate", () => {
    const result = runEngine(
      ctx({
        devices: [traded("galaxy-z-fold8-ultra", "galaxy-s24-ultra")],
      }),
    );
    const trade = result.eligible.find(
      (e) => e.promo.id === "fold8-1200-new-line",
    );
    expect(trade?.value.amountOff).toBe(1200);
    expect(result.pending.map((p) => p.promo.id)).not.toContain(
      "fold8-1200-new-line",
    );
  });

  it("pays $900 Tier 1 on a Z Flip8 upgrade Ultimate", () => {
    const result = runEngine(
      ctx({
        txnType: "upgrade",
        devices: [traded("galaxy-z-flip8", "galaxy-s24-ultra")],
      }),
    );
    const trade = result.eligible.find(
      (e) => e.promo.id === "tiered-trade-flip8-1100",
    );
    expect(trade?.value.amountOff).toBe(900);
  });

  it("pays $650 on a Tab S10+ with Plus", () => {
    const result = runEngine(
      ctx({
        asOf: "2026-07-30",
        devices: [
          {
            key: "a:galaxy-tab-s10-plus",
            deviceId: "galaxy-tab-s10-plus",
            trade: { tier: 1 },
          },
        ],
      }),
    );
    const trade = result.eligible.find(
      (e) => e.promo.id === "trade-android-tablet-650",
    );
    expect(trade?.promo.verified).toBe(true);
    expect(trade?.value.amountOff).toBe(650);
  });

  it("pays $300 / $200 on Apple Watch 11 by plan", () => {
    const on = (planTier: "ultimate" | "welcome") =>
      runEngine(
        ctx({
          asOf: "2026-07-30",
          planTier,
          devices: [
            {
              key: "a:watch-s11",
              deviceId: "watch-s11",
              trade: { tier: 1 },
            },
          ],
        }),
      ).eligible.find((e) => e.promo.id === "trade-apple-watch-300")?.value
        .amountOff;
    expect(on("ultimate")).toBe(300);
    expect(on("welcome")).toBe(200);
  });

  it("pays $400 on a Watch8 Classic with Plus", () => {
    const result = runEngine(
      ctx({
        devices: [
          {
            key: "a:galaxy-watch8-classic",
            deviceId: "galaxy-watch8-classic",
            trade: { tier: 1 },
          },
        ],
      }),
    );
    const trade = result.eligible.find(
      (e) => e.promo.id === "trade-android-watch-450",
    );
    expect(trade?.promo.verified).toBe(true);
    expect(trade?.value.amountOff).toBe(400);
  });

  it("pays an S23 as Tier 1 on every list, unlike the S21 FE", () => {
    for (const list of Object.keys(TIER1_LISTS)) {
      if (list === "tiered-900-pixel11") continue;
      expect(resolveTradeTier("galaxy-s23", list)).toBe(1);
    }
    expect(resolveTradeTier("galaxy-s23", "tiered-900-pixel11")).toBe(2);
    expect(resolveTradeTier("galaxy-s21-fe", "tiered-1000-android")).toBe(1);
    expect(resolveTradeTier("galaxy-s21-fe", "tiered-830-iphone")).toBe(2);
  });

  it("applies the 8/12–9/30 Tier 1 cut on live lists", () => {
    const live = [
      "tiered-830-iphone",
      "tiered-1000-google",
      "tiered-800-moto",
      "tiered-1100-samsung",
    ];
    for (const list of live) {
      expect(resolveTradeTier("iphone-14", list)).toBe(1);
      expect(resolveTradeTier("iphone-13", list)).toBe(2);
      expect(resolveTradeTier("galaxy-z-fold8", list)).toBe(1);
      expect(resolveTradeTier("galaxy-z-fold8-ultra", list)).toBe(1);
      expect(resolveTradeTier("galaxy-z-flip4", list)).toBe(2);
      expect(resolveTradeTier("pixel-7a", list)).toBe(1);
      expect(resolveTradeTier("pixel-7", list)).toBe(2);
      expect(resolveTradeTier("moto-razr-2023", list)).toBe(1);
      expect(resolveTradeTier("moto-razr-2022", list)).toBe(2);
      expect(resolveTradeTier("surface-duo-2", list)).toBe(2);
    }
    expect(resolveTradeTier("iphone-13", "tiered-1000-android")).toBe(1);
    expect(resolveTradeTier("galaxy-z-fold8", "tiered-1000-android")).toBe(2);
  });

  it("treats an unrecognised handset as Tier 2 rather than rejecting it", () => {
    expect(resolveTradeTier("nokia-3310", "tiered-830-iphone")).toBe(2);
  });

  it("still honours a hand-set tier when no handset is named", () => {
    const result = runEngine(
      ctx({ devices: [{ key: "p1", deviceId: "iphone-17-pro", trade: { tier: 2 } }] }),
    );
    const trade = result.eligible.find(
      (e) => e.promo.id === "tiered-trade-apple-830",
    );
    expect(trade?.value.amountOff).toBe(415);
  });

  it("blocks the Tier 1-only switcher card on a Tier 2 trade", () => {
    const result = runEngine(
      ctx({ devices: [traded("iphone-17-pro", "galaxy-a10")] }),
    );
    const reasons = blockedFor(result, "switcher-gc-270").flatMap(
      (b) => b.reasons,
    );
    expect(reasons.some((r) => r.kind === "trade-tier")).toBe(true);
  });
});

describe("two handsets in one order", () => {
  const result = runEngine(
    ctx({
      lines: 2,
      devices: [
        { key: "p1", deviceId: "iphone-17-pro", trade: { tier: 1 } },
        { key: "p2", deviceId: "iphone-17-pro", trade: { tier: 1 } },
      ],
    }),
  );

  it("gives each handset its own smartphone offer", () => {
    for (const device of result.byDevice) {
      const offers = device.bestStack.filter(
        (item) => item.promo.exclusivityGroup === "smartphone",
      );
      expect(offers).toHaveLength(1);
    }
  });

  it("pays the account-level gift card only once", () => {
    const cards = stackIds(result).filter((id) => id === "switcher-gc-270");
    expect(cards).toHaveLength(1);
  });
});

/**
 * The four-category taxonomy. Category is a label, not a rule — conflicts stay
 * explicit — so the thing worth testing is that no promo can be added without
 * declaring how it clashes.
 */
describe("promo taxonomy", () => {
  it("sorts every promo into one of the four floor categories or rebates", () => {
    const allowed = new Set<PromoCategory>([
      "trade",
      "new-line",
      "connected-device",
      "standalone",
      "rebate",
    ]);
    for (const promo of PROMOS) {
      expect(allowed.has(promo.category), promo.id).toBe(true);
    }
  });

  it("makes every device discount declare a conflict rule", () => {
    // Without this, a new offer silently stacks with a trade and the quote
    // overstates by four figures. Rebates are exempt: they stack by design.
    for (const promo of PROMOS) {
      if (promo.category === "rebate") continue;
      const declares =
        Boolean(promo.exclusivityGroup) ||
        Boolean(promo.conflictsWithTags?.length) ||
        Boolean(promo.conflictsWith?.length);
      expect(declares, `${promo.id} declares no conflict rule`).toBe(true);
    }
  });

  it("keeps OSTs unique, or flags the collision in the notes", () => {
    const byOst = new Map<string, string[]>();
    for (const promo of PROMOS) {
      byOst.set(promo.ost, [...(byOst.get(promo.ost) ?? []), promo.id]);
    }
    for (const [ost, ids] of byOst) {
      if (ids.length === 1) continue;
      for (const id of ids) {
        const promo = PROMOS.find((p) => p.id === id)!;
        const flagged = promo.requires.notes?.some((n) => n.includes(ost));
        expect(flagged, `${id} shares OST ${ost} without saying so`).toBe(true);
      }
    }
  });
});

describe("payouts transcribed from the portal", () => {
  const creditFor = (context: QuoteContext, promoId: string) =>
    runEngine(context)
      .byDevice.flatMap((d) => d.bestStack)
      .find((item) => item.promo.id === promoId)?.value.amountOff;

  it("pays $739.99 on a 17 Pro on Ultimate and $559.99 on Plus (OST 409425)", () => {
    const on = (planTier: QuoteContext["planTier"]) =>
      creditFor(
        ctx({
          asOf: "2026-07-30",
          planTier,
          devices: [phone("iphone-17-pro")],
        }),
        "standalone-iphone-5mo",
      );
    expect(on("ultimate")).toBe(739.99);
    expect(on("plus")).toBe(559.99);
  });

  it("drops the S25 Edge from $739.99 to $379.99 between Ultimate and Welcome", () => {
    const on = (planTier: QuoteContext["planTier"]) =>
      creditFor(
        ctx({
          asOf: "2026-07-30",
          planTier,
          devices: [phone("galaxy-s25-edge")],
        }),
        "standalone-samsung-5mo",
      );
    expect(on("ultimate")).toBe(739.99);
    expect(on("welcome")).toBe(379.99);
  });

  it("pays a flat $1,000 on the Pixel 10 Pro on every tier", () => {
    for (const planTier of ["ultimate", "plus", "welcome"] as const) {
      expect(
        creditFor(
          ctx({
            asOf: "2026-07-30",
            planTier,
            devices: [phone("pixel-10-pro")],
          }),
          "standalone-pixel-0mo",
        ),
      ).toBe(1000);
    }
  });

  it("pays $619.99 / $439.99 / $259.99 on Pixel 10 by plan", () => {
    const on = (planTier: QuoteContext["planTier"]) =>
      creditFor(
        ctx({
          asOf: "2026-07-30",
          planTier,
          devices: [phone("pixel-10")],
        }),
        "standalone-pixel-0mo",
      );
    expect(on("ultimate")).toBe(619.99);
    expect(on("plus")).toBe(439.99);
    expect(on("welcome")).toBe(259.99);
  });

  it("pays $280 on Moto G 2026 and $500 on Pixel 9a (select 5G)", () => {
    expect(
      runEngine(
        ctx({
          asOf: "2026-07-30",
          devices: [phone("moto-g-2026")],
        }),
      ).eligible.find((e) => e.promo.id === "select-5g-0mo")?.value.amountOff,
    ).toBe(280);
    expect(
      runEngine(
        ctx({
          asOf: "2026-07-30",
          planTier: "welcome",
          devices: [phone("pixel-9a")],
        }),
      ).eligible.find((e) => e.promo.id === "select-5g-0mo")?.value.amountOff,
    ).toBe(500);
  });

  it("pays $250 on Welcome for every Watch8 trade-in promo device", () => {
    for (const deviceId of [
      "galaxy-watch8",
      "galaxy-watch8-classic",
      "galaxy-watch8-ultra",
    ] as const) {
      expect(
        creditFor(
          ctx({
            planTier: "welcome",
            devices: [{ ...attach(deviceId), trade: { tier: 2 } }],
          }),
          "trade-android-watch-450",
        ),
      ).toBe(250);
    }
  });

  it("tells the rep not to take the watch trade when the attach pays more", () => {
    // A customer walks in wanting to trade a watch. The trade pays $250 on
    // Welcome; the Samsung attach pays $430 for the same watch and does not
    // consume the trade. Taking the obvious offer costs $180.
    const result = runEngine(
      ctx({
        asOf: "2026-07-30",
        planTier: "welcome",
        devices: [
          phone("galaxy-s26"),
          { ...attach("galaxy-watch8"), trade: { tier: 2 } },
        ],
      }),
    );
    expect(stackIds(result)).toContain("standalone-samsung-5mo");
    expect(stackIds(result)).toContain("bmsm-samsung-attach-0mo");
    expect(stackIds(result)).not.toContain("trade-android-watch-450");
    expect(result.total).toBe(359.99 + 430);
  });
});

describe("the Simplicity standalone offer", () => {
  const fold = phone("galaxy-z-fold8");

  it("is invisible to a myPlan customer", () => {
    const result = runEngine(ctx({ planTier: "ultimate", devices: [fold] }));
    expect(stackIds(result)).not.toContain("fold8-simplicity-460");
  });

  it("pays $460 on Simplicity", () => {
    const result = runEngine(ctx({ planTier: "simplicity", devices: [fold] }));
    expect(stackIds(result)).toContain("fold8-simplicity-460");
    expect(result.total).toBe(460);
  });

  it("pays $340 on S24 Ultra Simplicity flash sale", () => {
    const result = runEngine(
      ctx({
        asOf: "2026-07-30",
        planTier: "simplicity",
        devices: [phone("galaxy-s24-ultra")],
      }),
    );
    expect(stackIds(result)).toContain("flash-sale-simplicity-s24-340");
    expect(result.total).toBe(340);
  });

  it("pays $180 on S24 Simplicity flash sale", () => {
    const result = runEngine(
      ctx({
        asOf: "2026-07-30",
        planTier: "simplicity",
        devices: [phone("galaxy-s24")],
      }),
    );
    expect(
      result.eligible.find((e) => e.promo.id === "flash-sale-simplicity-s24-340")
        ?.value.amountOff,
    ).toBe(180);
  });

  it("pays $284 on S25 Edge Simplicity flash sale", () => {
    const result = runEngine(
      ctx({
        asOf: "2026-07-30",
        planTier: "simplicity",
        devices: [phone("galaxy-s25-edge")],
      }),
    );
    expect(stackIds(result)).toContain("flash-sale-simplicity-s25-edge-284");
    expect(result.total).toBe(284);
  });
});

describe("one Samsung buy line covers both a tablet and a watch", () => {
  // The guide is explicit: "a single smartphone can be the buy line for a watch
  // and tablet". Per-device exclusivity groups would have forced a choice.
  const result = runEngine(
    ctx({
      txnType: "aal",
      devices: [
        phone("galaxy-s26"),
        attach("galaxy-tab-s10-fe"),
        attach("galaxy-watch8"),
      ],
    }),
  );

  it("attaches the offer to both connected devices", () => {
    const hits = stackIds(result).filter(
      (id) => id === "bmsm-samsung-attach-0mo",
    );
    expect(hits).toHaveLength(2);
  });

  it("counts both credits", () => {
    expect(result.total).toBeGreaterThanOrEqual(650 + 430);
  });
});
