import { describe, expect, it } from "vitest";
import { PROMOS } from "@/data/promos";
import { resolveTradeTier } from "@/data/tradeTiers";
import { runEngine } from "@/lib/engine";
import type { QuoteContext, QuoteDevice } from "@/lib/engine/types";
import { INITIAL_STATE, type QuoteState } from "@/lib/quote/state";
import {
  isSpiffWindow,
  pixelSpiffUnitsInState,
  spiffPayout,
} from "@/lib/launch/pixelSpiff";

const AS_OF = "2026-08-14";

const BASE: QuoteContext = {
  channel: "omni",
  planTier: "ultimate",
  lines: 1,
  txnType: "new-account",
  portIn: true,
  newAccount: true,
  devices: [],
  asOf: AS_OF,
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

function credit(
  promoId: string,
  result: ReturnType<typeof runEngine>,
): number | undefined {
  return result.byDevice
    .flatMap((d) => d.bestStack)
    .find((s) => s.promo.id === promoId)?.value.amountOff;
}

describe("Pixel 11 launch engine", () => {
  it("pays standalone BIC by model on Ultimate", () => {
    const expected: [string, number][] = [
      ["pixel-11", 719.99],
      ["pixel-11-pro", 739.99],
      ["pixel-11-pro-xl", 759.99],
      ["pixel-11-pro-fold", 819.99],
    ];
    for (const [id, amount] of expected) {
      const result = runEngine(ctx({ devices: [phone(id)] }));
      expect(credit("standalone-pixel-11-5mo", result), id).toBe(amount);
    }
  });

  it("pays $900 / Welcome $360 on Pixel 11 upgrade Tier 1", () => {
    const ultimate = runEngine(
      ctx({
        txnType: "upgrade",
        portIn: false,
        newAccount: false,
        devices: [phone("pixel-11-pro", 1)],
      }),
    );
    expect(credit("tiered-trade-pixel-11-900-upgrade", ultimate)).toBe(900);

    const welcome = runEngine(
      ctx({
        planTier: "welcome",
        txnType: "upgrade",
        portIn: false,
        newAccount: false,
        devices: [phone("pixel-11-pro", 1)],
      }),
    );
    expect(credit("tiered-trade-pixel-11-900-upgrade", welcome)).toBe(360);
  });

  it("pays new-line trade by plan with any-condition trade", () => {
    expect(
      credit(
        "trade-pixel-11-1100-newline",
        runEngine(ctx({ devices: [phone("pixel-11-pro", 2)] })),
      ),
    ).toBe(1100);
    expect(
      credit(
        "trade-pixel-11-1100-newline",
        runEngine(
          ctx({ planTier: "plus", devices: [phone("pixel-11-pro", 2)] }),
        ),
      ),
    ).toBe(900);
    expect(
      credit(
        "trade-pixel-11-1100-newline",
        runEngine(
          ctx({ planTier: "welcome", devices: [phone("pixel-11-pro", 2)] }),
        ),
      ),
    ).toBe(600);
  });

  it("keeps the $1,100 new-line trade through Sep 2 and drops it Sep 3", () => {
    const live = runEngine(
      ctx({ asOf: "2026-09-02", devices: [phone("pixel-11-pro", 2)] }),
    );
    expect(stackIds(live)).toContain("trade-pixel-11-1100-newline");

    const expired = runEngine(
      ctx({ asOf: "2026-09-03", devices: [phone("pixel-11-pro", 2)] }),
    );
    expect(stackIds(expired)).not.toContain("trade-pixel-11-1100-newline");
  });

  it("pays $380 instant on Simplicity Pixel 11 Pro XL", () => {
    const simplicity = runEngine(
      ctx({
        planTier: "simplicity",
        txnType: "aal",
        newAccount: false,
        devices: [phone("pixel-11-pro-xl")],
      }),
    );
    const item = simplicity.byDevice
      .flatMap((d) => d.bestStack)
      .find((s) => s.promo.id === "pixel-11-simplicity-380");
    expect(item?.value.amountOff).toBe(380);
    expect(item?.value.termMonths).toBe(0);

    const myPlan = runEngine(ctx({ devices: [phone("pixel-11-pro-xl")] }));
    expect(stackIds(myPlan)).not.toContain("pixel-11-simplicity-380");
  });

  it("does not rank Pixel 11 promos before 8/12", () => {
    const result = runEngine(
      ctx({ asOf: "2026-07-25", devices: [phone("pixel-11-pro")] }),
    );
    expect(stackIds(result)).not.toContain("standalone-pixel-11-5mo");
    expect(stackIds(result)).not.toContain("trade-pixel-11-1100-newline");
    expect(
      PROMOS.find((p) => p.id === "standalone-pixel-11-5mo")?.effectiveFrom,
    ).toBe("2026-08-12");
  });

  it("attaches Pixel Watch 5 BMSM with a Pixel phone", () => {
    const result = runEngine(
      ctx({ devices: [phone("pixel-11-pro"), attach("pixel-watch-5")] }),
    );
    expect(stackIds(result)).toContain("bmsm-pixel-watch5-0mo");
    expect(credit("bmsm-pixel-watch5-0mo", result)).toBe(500);
  });

  it("uses Pixel 8+ as Tier 1 on the $900 Pixel 11 upgrade list", () => {
    expect(resolveTradeTier("pixel-8", "tiered-900-pixel11")).toBe(1);
    expect(resolveTradeTier("pixel-8a", "tiered-900-pixel11")).toBe(1);
    expect(resolveTradeTier("pixel-11-pro", "tiered-900-pixel11")).toBe(1);
    expect(resolveTradeTier("pixel-7a", "tiered-900-pixel11")).toBe(2);
    expect(resolveTradeTier("pixel-6", "tiered-900-pixel11")).toBe(2);
  });
});

describe("Pixel SPIFF", () => {
  it("pays $0 below the 2-unit threshold", () => {
    expect(spiffPayout(1)).toEqual({ perUnit: 0, stretch: 0, total: 0 });
  });

  it("pays $60 at two units", () => {
    expect(spiffPayout(2)).toEqual({ perUnit: 60, stretch: 0, total: 60 });
  });

  it("includes the 5-unit stretch", () => {
    expect(spiffPayout(5)).toEqual({ perUnit: 150, stretch: 100, total: 250 });
  });

  it("includes both stretch tiers at 10 units", () => {
    expect(spiffPayout(10)).toEqual({ perUnit: 300, stretch: 600, total: 900 });
  });

  it("bounds the SPIFF window", () => {
    expect(isSpiffWindow("2026-08-12")).toBe(true);
    expect(isSpiffWindow("2026-08-14")).toBe(true);
    expect(isSpiffWindow("2026-09-08")).toBe(true);
    expect(isSpiffWindow("2026-08-11")).toBe(false);
    expect(isSpiffWindow("2026-09-09")).toBe(false);
  });

  it("counts financed Pixel 11 buys only", () => {
    const state: QuoteState = {
      ...INITIAL_STATE,
      devices: [
        {
          key: "a",
          deviceId: "pixel-11-pro",
          deviceMode: "finance",
          intent: "upgrade",
        },
        {
          key: "b",
          deviceId: "pixel-11",
          deviceMode: "finance",
          intent: "upgrade",
        },
        {
          key: "c",
          deviceId: "iphone-17",
          deviceMode: "finance",
          intent: "upgrade",
        },
        {
          key: "d",
          deviceId: "pixel-11-pro-xl",
          deviceMode: "keep-current",
          intent: "keep",
        },
      ],
    };
    expect(pixelSpiffUnitsInState(state)).toBe(2);
  });
});
