import { describe, expect, it } from "vitest";
import {
  HOME_INTERNET,
  MOBILE_HOME_DISCOUNT,
  SIMPLICITY_BASE_PER_LINE,
  growthDiscount,
  planPrice,
  simplicityDeviceTier,
  simplicityPerLine,
} from "@/config/pricing";
import {
  MEMBERSHIPS,
  TOTAL_MEMBERSHIP_CAVEAT,
  compareProtection,
  geekSquadBand,
  protectionFor,
} from "@/config/protection";
import type { EngineResult } from "@/lib/engine/types";
import { computeQuote } from "@/lib/quote/math";
import { INITIAL_STATE, type QuoteState, quoteReducer } from "@/lib/quote/state";

describe("Simplicity", () => {
  it("is flat per line at every line count", () => {
    for (const lines of [1, 2, 3, 4, 5]) {
      expect(planPrice("simplicity", lines)?.perLine).toBe(
        SIMPLICITY_BASE_PER_LINE,
      );
    }
  });

  it("reaches the worksheet's advertised prices", () => {
    // $45 base, $30 with Switch & Save, $27 once Those Who Serve comes off.
    expect(simplicityPerLine([])).toBe(45);
    expect(simplicityPerLine(["switch-save"])).toBe(30);
    expect(simplicityPerLine(["those-who-serve"])).toBe(40.5);
    expect(simplicityPerLine(["switch-save", "those-who-serve"])).toBe(27);
  });

  it("treats Bring a Number as the same $15 as Switch & Save", () => {
    expect(simplicityPerLine(["bring-a-number"])).toBe(
      simplicityPerLine(["switch-save"]),
    );
  });

  it("puts an $830 phone in Plus and a $1,200 phone in Pro", () => {
    expect(simplicityDeviceTier(829.99)?.monthly).toBe(35);
    expect(simplicityDeviceTier(830)?.monthly).toBe(35);
    expect(simplicityDeviceTier(830.01)?.monthly).toBe(50);
    expect(simplicityDeviceTier(1200)?.monthly).toBe(50);
    expect(simplicityDeviceTier(1300)).toBeNull();
  });
});

describe("myPlan pricing reconciles with the worksheet", () => {
  // The worksheet prints gross totals; PLAN_PER_LINE is net of the automatic
  // account-level growth discount. Adding it back should reproduce the sheet.
  const gross = (tier: "ultimate" | "plus" | "welcome", lines: number) =>
    Math.round((planPrice(tier, lines)!.total + growthDiscount(lines)) * 100) /
    100;

  it("reproduces the Ultimate column", () => {
    expect(gross("ultimate", 1)).toBe(95);
    expect(gross("ultimate", 2)).toBe(170);
    expect(gross("ultimate", 3)).toBe(209.99);
    expect(gross("ultimate", 4)).toBe(240);
  });

  it("reproduces the Plus and Welcome one-line prices", () => {
    expect(gross("plus", 1)).toBe(80);
    expect(gross("welcome", 1)).toBe(65);
  });
});

describe("Best Buy protection", () => {
  it("prices AppleCare+ straight off the worksheet", () => {
    const standard = protectionFor("iphone-17-pro", undefined, "basic");
    expect(standard?.kind).toBe("applecare");
    expect(standard?.monthly).toBe(10.49);
    expect(standard?.twoYear).toBe(199);
    expect(standard?.assumed).toBe(false);

    const theft = protectionFor("iphone-17-pro", undefined, "complete");
    expect(theft?.monthly).toBe(13.99);
    expect(theft?.twoYear).toBe(269);
  });

  it("flags an older iPhone as priced at the nearest tier", () => {
    const plan = protectionFor("iphone-16", undefined, "basic");
    expect(plan?.kind).toBe("applecare");
    expect(plan?.assumed).toBe(true);
  });

  it("falls back to a Geek Squad band for Android", () => {
    const plan = protectionFor("galaxy-s26-ultra", undefined, "complete");
    expect(plan?.kind).toBe("geek-squad");
    // $1,299.99 lands in the top band.
    expect(plan?.monthly).toBe(17.99);
  });

  it("puts each price on the right side of a band boundary", () => {
    expect(geekSquadBand(399).label).toBe("$0–$399");
    expect(geekSquadBand(400).label).toBe("$400–$699");
    expect(geekSquadBand(949).label).toBe("$700–$949");
    expect(geekSquadBand(950).label).toBe("$950–$1,149");
    expect(geekSquadBand(1150).label).toBe("$1,150 and up");
    expect(geekSquadBand(5000).label).toBe("$1,150 and up");
  });

  it("uses Geek Squad for iPads and watches, which AppleCare is not priced for", () => {
    expect(protectionFor("ipad-a16", 599, "basic")?.kind).toBe("geek-squad");
    expect(protectionFor("watch-s11", undefined, "basic")?.kind).toBe(
      "geek-squad",
    );
  });
});

describe("standalone protection vs My Best Buy Total", () => {
  const plans = (deviceIds: string[]) =>
    deviceIds
      .map((id) => protectionFor(id, undefined, "complete")!)
      .filter(Boolean);

  it("keeps standalone cheaper for a single phone", () => {
    const c = compareProtection(plans(["iphone-17-pro"]));
    // $269 of AppleCare+ against $399.98 of membership.
    expect(c.recommendation).toBe("standalone");
    expect(c.savingsWithTotal).toBeLessThan(0);
  });

  it("flips to Total once the order carries a few devices", () => {
    const c = compareProtection(
      plans(["iphone-17-pro", "iphone-17-pro-max", "iphone-17"]),
    );
    expect(c.recommendation).toBe("total");
    expect(c.savingsWithTotal).toBeGreaterThan(0);
    expect(c.totalMembershipTwoYear).toBe(MEMBERSHIPS.total.annual * 2);
  });

  it("names the device count where the membership takes over", () => {
    const c = compareProtection(
      plans(["iphone-17-pro", "iphone-17-pro-max", "iphone-17"]),
    );
    expect(c.breakEvenDevices).toBe(2);
  });
});

describe("the quote tape", () => {
  const emptyEngine: EngineResult = {
    byDevice: [],
    eligible: [],
    blocked: [],
    nearMisses: [],
    pending: [],
    total: 0,
    upTo: 0,
  };

  const base = (patch: Partial<QuoteState> = {}): QuoteState => ({
    ...INITIAL_STATE,
    ...patch,
  });

  it("prices a Simplicity account off the discounted per-line figure", () => {
    const math = computeQuote(
      base({
        planTier: "simplicity",
        lines: 3,
        simplicityDiscounts: ["switch-save"],
      }),
      emptyEngine,
    );
    expect(math.planPerLine).toBe(30);
    expect(math.planTotal).toBe(90);
    // $15 off each of three lines.
    expect(math.simplicityDiscountMonthly).toBe(45);
  });

  it("leaves myPlan alone when Simplicity discounts are somehow set", () => {
    const math = computeQuote(
      base({
        planTier: "ultimate",
        lines: 2,
        simplicityDiscounts: ["switch-save"],
      }),
      emptyEngine,
    );
    expect(math.planTotal).toBe(155);
    expect(math.simplicityDiscountMonthly).toBe(0);
  });

  it("states savings monthly and annually from the same breakdown", () => {
    const math = computeQuote(
      base({
        planTier: "simplicity",
        lines: 2,
        simplicityDiscounts: ["switch-save"],
        homeInternet: "5g-home-plus",
      }),
      emptyEngine,
    );
    const summed = math.savingsBreakdown.reduce((s, l) => s + l.monthly, 0);
    expect(math.savingsMonthly).toBeCloseTo(summed, 2);
    expect(math.savingsAnnual).toBeCloseTo(math.savingsMonthly * 12, 2);
    // $30 of Simplicity discount plus the $15 mobile+home discount.
    expect(math.savingsMonthly).toBe(45);
  });

  it("charges the with-mobile home internet rate when there are lines", () => {
    const math = computeQuote(
      base({ lines: 1, homeInternet: "5g-home-ultimate" }),
      emptyEngine,
    );
    expect(math.homeInternetMonthly).toBe(60);
    expect(math.homeInternetSavings).toBe(15);
  });

  it("warns that the Total membership has to stay active", () => {
    const math = computeQuote(
      base({
        membership: "total",
        devices: [
          { key: "a", deviceId: "iphone-17-pro", retail: 1099.99, protect: true },
        ],
      }),
      emptyEngine,
    );
    expect(math.caveats).toContain(TOTAL_MEMBERSHIP_CAVEAT);
  });

  it("does not bill a membership that is covering nothing", () => {
    const math = computeQuote(
      base({ membership: "total", devices: [] }),
      emptyEngine,
    );
    expect(math.protectionTotal).toBe(0);
    expect(math.membershipMonthly).toBe(0);
    expect(math.caveats).not.toContain(TOTAL_MEMBERSHIP_CAVEAT);
  });
});

describe("the Simplicity discount reducer", () => {
  it("swaps Switch & Save for Bring a Number rather than stacking them", () => {
    const withSwitch = quoteReducer(INITIAL_STATE, {
      type: "toggleSimplicityDiscount",
      id: "switch-save",
    });
    const swapped = quoteReducer(withSwitch, {
      type: "toggleSimplicityDiscount",
      id: "bring-a-number",
    });
    expect(swapped.simplicityDiscounts).toEqual(["bring-a-number"]);
    expect(simplicityPerLine(swapped.simplicityDiscounts)).toBe(30);
  });

  it("lets Those Who Serve stack on top of the $15", () => {
    let state = quoteReducer(INITIAL_STATE, {
      type: "toggleSimplicityDiscount",
      id: "switch-save",
    });
    state = quoteReducer(state, {
      type: "toggleSimplicityDiscount",
      id: "those-who-serve",
    });
    expect(simplicityPerLine(state.simplicityDiscounts)).toBe(27);
  });
});

describe("home internet", () => {
  it("discounts every tier by the same $15 for having mobile", () => {
    for (const plan of HOME_INTERNET) {
      expect(plan.standalone - plan.withMobile).toBe(MOBILE_HOME_DISCOUNT);
    }
  });
});
