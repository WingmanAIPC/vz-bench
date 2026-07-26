import { describe, expect, it } from "vitest";
import {
  HOME_INTERNET,
  MOBILE_HOME_DISCOUNT,
  SIMPLICITY_MYPLAN_SWITCH_PER_LINE,
  SIMPLICITY_NEW_ACCOUNT_PER_LINE,
  VERIZON_ONE_ID,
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
  it("is flat per line at every line count in the plan table", () => {
    for (const lines of [1, 2, 3, 4, 5]) {
      expect(planPrice("simplicity", lines)?.perLine).toBe(
        SIMPLICITY_MYPLAN_SWITCH_PER_LINE,
      );
    }
  });

  it("charges $30/line for new accounts switching to Verizon", () => {
    expect(simplicityPerLine([], "new-account")).toBe(
      SIMPLICITY_NEW_ACCOUNT_PER_LINE,
    );
    expect(simplicityPerLine(["those-who-serve"], "new-account")).toBe(27);
  });

  it("charges $45/line for existing customers switching from myPlan", () => {
    expect(simplicityPerLine([], "aal")).toBe(SIMPLICITY_MYPLAN_SWITCH_PER_LINE);
    expect(simplicityPerLine([], "upgrade")).toBe(
      SIMPLICITY_MYPLAN_SWITCH_PER_LINE,
    );
    expect(simplicityPerLine(["those-who-serve"], "aal")).toBe(40.5);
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

  it("prices a new-account Simplicity quote at $30/line", () => {
    const math = computeQuote(
      base({
        planTier: "simplicity",
        txnType: "new-account",
        lines: 3,
      }),
      emptyEngine,
    );
    expect(math.planPerLine).toBe(30);
    expect(math.planTotal).toBe(90);
    expect(math.simplicityDiscountMonthly).toBe(0);
  });

  it("prices an existing-customer Simplicity quote at $45/line", () => {
    const math = computeQuote(
      base({
        planTier: "simplicity",
        txnType: "aal",
        lines: 2,
      }),
      emptyEngine,
    );
    expect(math.planPerLine).toBe(45);
    expect(math.planTotal).toBe(90);
  });

  it("applies Those Who Serve on top of the txn-type base rate", () => {
    const math = computeQuote(
      base({
        planTier: "simplicity",
        txnType: "new-account",
        lines: 2,
        simplicityDiscounts: ["those-who-serve"],
      }),
      emptyEngine,
    );
    expect(math.planPerLine).toBe(27);
    expect(math.planTotal).toBe(54);
    expect(math.simplicityDiscountMonthly).toBe(6);
  });

  it("leaves myPlan alone when Simplicity discounts are somehow set", () => {
    const math = computeQuote(
      base({
        planTier: "ultimate",
        lines: 2,
        simplicityDiscounts: ["those-who-serve"],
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
        txnType: "new-account",
        lines: 2,
        homeInternet: "5g-home-plus",
      }),
      emptyEngine,
    );
    const summed = math.savingsBreakdown.reduce((s, l) => s + l.monthly, 0);
    expect(math.savingsMonthly).toBeCloseTo(summed, 2);
    expect(math.savingsAnnual).toBeCloseTo(math.savingsMonthly * 12, 2);
    expect(math.savingsMonthly).toBe(15);
  });

  it("charges the with-mobile home internet rate when there are lines", () => {
    const math = computeQuote(
      base({ lines: 1, homeInternet: "5g-home-ultimate" }),
      emptyEngine,
    );
    expect(math.homeInternetMonthly).toBe(60);
    expect(math.homeInternetSavings).toBe(15);
  });

  it("bundles Verizon One at $70 for one Simplicity line plus home internet", () => {
    const math = computeQuote(
      base({
        planTier: "simplicity",
        txnType: "new-account",
        lines: 1,
        homeInternet: VERIZON_ONE_ID,
      }),
      emptyEngine,
    );
    expect(math.planTotal).toBe(0);
    expect(math.verizonOneMonthly).toBe(70);
    expect(math.monthlyTotal).toBe(70);
  });

  it("adds extra Simplicity lines on top of Verizon One", () => {
    const math = computeQuote(
      base({
        planTier: "simplicity",
        txnType: "new-account",
        lines: 3,
        homeInternet: VERIZON_ONE_ID,
      }),
      emptyEngine,
    );
    expect(math.verizonOneMonthly).toBe(130);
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
  it("toggles Those Who Serve on and off", () => {
    const withDiscount = quoteReducer(INITIAL_STATE, {
      type: "toggleSimplicityDiscount",
      id: "those-who-serve",
    });
    expect(withDiscount.simplicityDiscounts).toEqual(["those-who-serve"]);
    expect(simplicityPerLine(withDiscount.simplicityDiscounts, "new-account")).toBe(
      27,
    );

    const cleared = quoteReducer(withDiscount, {
      type: "toggleSimplicityDiscount",
      id: "those-who-serve",
    });
    expect(cleared.simplicityDiscounts).toEqual([]);
  });
});

describe("home internet", () => {
  it("discounts every non-bundle tier by the same $15 for having mobile", () => {
    for (const plan of HOME_INTERNET.filter((p) => !p.isBundle)) {
      expect(plan.standalone - plan.withMobile).toBe(MOBILE_HOME_DISCOUNT);
    }
  });

  it("includes VHI Lite Extra and Verizon One", () => {
    expect(HOME_INTERNET.some((p) => p.id === "vhi-lite-extra")).toBe(true);
    expect(HOME_INTERNET.some((p) => p.id === VERIZON_ONE_ID)).toBe(true);
  });
});
