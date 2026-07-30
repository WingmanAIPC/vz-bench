import { describe, expect, it } from "vitest";
import {
  HOME_INTERNET,
  MOBILE_HOME_DISCOUNT,
  PLAN_PER_LINE_LEGACY_NET_OF_GROWTH,
  SIMPLICITY_MYPLAN_SWITCH_PER_LINE,
  SIMPLICITY_NEW_ACCOUNT_PER_LINE,
  VERIZON_ONE_ID,
  growthDiscount,
  incrementalMixedLineCost,
  mixedPlanPrice,
  myPlanAccountDiscountAmount,
  myPlanAccountDiscountAvailable,
  myPlanAutopayShortfallPerLine,
  planPrice,
  priceConnectedDevices,
  simplicityDeviceTier,
  simplicityPerLine,
  simplicityQualifiesForReducedRate,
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

  it("charges $30/line on new-account with port-in or uploaded bill", () => {
    expect(simplicityPerLine([], "new-account", true, false)).toBe(
      SIMPLICITY_NEW_ACCOUNT_PER_LINE,
    );
    expect(simplicityPerLine([], "new-account", false, true)).toBe(
      SIMPLICITY_NEW_ACCOUNT_PER_LINE,
    );
    expect(simplicityPerLine(["those-who-serve"], "new-account", true, false)).toBe(
      27,
    );
  });

  it("charges $30/line for prepaid-to-postpaid", () => {
    expect(simplicityPerLine([], "pre-to-post", false, false)).toBe(
      SIMPLICITY_NEW_ACCOUNT_PER_LINE,
    );
  });

  it("charges $45/line on upgrade and add-a-line even with port-in", () => {
    expect(simplicityPerLine([], "upgrade", true, false)).toBe(
      SIMPLICITY_MYPLAN_SWITCH_PER_LINE,
    );
    expect(simplicityPerLine([], "aal", true, true)).toBe(
      SIMPLICITY_MYPLAN_SWITCH_PER_LINE,
    );
  });

  it("charges $45/line on new-account without port-in or uploaded bill", () => {
    expect(simplicityPerLine([], "new-account", false, false)).toBe(
      SIMPLICITY_MYPLAN_SWITCH_PER_LINE,
    );
    expect(
      simplicityPerLine(["those-who-serve"], "new-account", false, false),
    ).toBe(40.5);
  });

  it("qualifies for reduced rate only on switcher / prepaid-to-postpaid", () => {
    expect(simplicityQualifiesForReducedRate("new-account", true, false)).toBe(
      true,
    );
    expect(simplicityQualifiesForReducedRate("new-account", false, true)).toBe(
      true,
    );
    expect(simplicityQualifiesForReducedRate("new-account", false, false)).toBe(
      false,
    );
    expect(simplicityQualifiesForReducedRate("pre-to-post", false, false)).toBe(
      true,
    );
    expect(simplicityQualifiesForReducedRate("upgrade", true, false)).toBe(
      false,
    );
    expect(simplicityQualifiesForReducedRate("aal", true, true)).toBe(false);
  });

  it("puts an $830 phone in Plus and a $1,200 phone in Pro", () => {
    expect(simplicityDeviceTier(829.99)?.monthly).toBe(35);
    expect(simplicityDeviceTier(830)?.monthly).toBe(35);
    expect(simplicityDeviceTier(830.01)?.monthly).toBe(50);
    expect(simplicityDeviceTier(1200)?.monthly).toBe(50);
    expect(simplicityDeviceTier(1300)).toBeNull();
  });
});

describe("myPlan pricing matches the AutoPay worksheet", () => {
  it("reproduces the Ultimate column", () => {
    expect(planPrice("ultimate", 1)).toMatchObject({ perLine: 95, total: 95 });
    expect(planPrice("ultimate", 2)).toMatchObject({ perLine: 85, total: 170 });
    expect(planPrice("ultimate", 3)).toMatchObject({ perLine: 70, total: 210 });
    expect(planPrice("ultimate", 4)).toMatchObject({ perLine: 60, total: 240 });
    expect(planPrice("ultimate", 5)).toMatchObject({ perLine: 60, total: 300 });
  });

  it("reproduces the Plus and Welcome columns", () => {
    expect(planPrice("plus", 1)).toMatchObject({ perLine: 80, total: 80 });
    expect(planPrice("plus", 2)).toMatchObject({ perLine: 70, total: 140 });
    expect(planPrice("plus", 3)).toMatchObject({ perLine: 55, total: 165 });
    expect(planPrice("plus", 4)).toMatchObject({ perLine: 45, total: 180 });
    expect(planPrice("welcome", 1)).toMatchObject({ perLine: 65, total: 65 });
    expect(planPrice("welcome", 2)).toMatchObject({ perLine: 55, total: 110 });
    expect(planPrice("welcome", 3)).toMatchObject({ perLine: 40, total: 120 });
    expect(planPrice("welcome", 4)).toMatchObject({ perLine: 30, total: 120 });
  });

  it("keeps the legacy net-of-growth table available to switch back", () => {
    // Do not delete PLAN_PER_LINE_LEGACY_NET_OF_GROWTH — POS will flip again.
    const legacy = PLAN_PER_LINE_LEGACY_NET_OF_GROWTH.ultimate;
    expect(
      Math.round((legacy[1] + growthDiscount(1)) * 100) / 100,
    ).toBe(95);
    expect(
      Math.round((legacy[2] * 2 + growthDiscount(2)) * 100) / 100,
    ).toBe(170);
  });
});

describe("mixed myPlan pricing", () => {
  it("prices each line at the shared account line-count rate", () => {
    // 2 Welcome + 2 Plus + 1 Ultimate on 5 lines → 4+ rates
    const price = mixedPlanPrice([
      "welcome",
      "welcome",
      "plus",
      "plus",
      "ultimate",
    ]);
    expect(price).toMatchObject({
      total: 210,
      lines: 5,
      estimated: false,
    });
    expect(price?.breakdown).toEqual([
      { tier: "ultimate", count: 1, perLine: 60, subtotal: 60 },
      { tier: "plus", count: 2, perLine: 45, subtotal: 90 },
      { tier: "welcome", count: 2, perLine: 30, subtotal: 60 },
    ]);
  });

  it("computes incremental cost when adding another Ultimate line", () => {
    // 2 Ultimate → 3 Ultimate: $170 → $210 = $40
    expect(incrementalMixedLineCost(["ultimate", "ultimate"], "ultimate")).toBe(
      40,
    );
  });

  it("computes incremental cost on a mixed account", () => {
    // 2 Welcome + 1 Plus on 3 lines = 2×40 + 1×55 = 135
    // add Welcome → 4 lines = 3×30 + 1×45 = 135 → incremental $0
    expect(
      incrementalMixedLineCost(["welcome", "welcome", "plus"], "welcome"),
    ).toBe(0);
  });
});

describe("myPlan Those Who Serve / Student account discounts", () => {
  it("matches the worksheet table for Those Who Serve", () => {
    expect(myPlanAccountDiscountAmount("those-who-serve", 1)).toBe(10);
    expect(myPlanAccountDiscountAmount("those-who-serve", 2)).toBe(25);
    expect(myPlanAccountDiscountAmount("those-who-serve", 3)).toBe(25);
    expect(myPlanAccountDiscountAmount("those-who-serve", 4)).toBe(20);
    expect(myPlanAccountDiscountAmount("those-who-serve", 5)).toBe(20);
  });

  it("matches the worksheet table for Student (1–2 only)", () => {
    expect(myPlanAccountDiscountAmount("student", 1)).toBe(10);
    expect(myPlanAccountDiscountAmount("student", 2)).toBe(25);
    expect(myPlanAccountDiscountAmount("student", 3)).toBe(0);
    expect(myPlanAccountDiscountAmount("student", 4)).toBe(0);
    expect(myPlanAccountDiscountAvailable("student", 2)).toBe(true);
    expect(myPlanAccountDiscountAvailable("student", 3)).toBe(false);
  });

  it("applies Those Who Serve off the Verizon bill on myPlan", () => {
    const math = computeQuote(
      {
        ...INITIAL_STATE,
        lines: 4,
        linePlans: ["ultimate", "ultimate", "ultimate", "ultimate"],
        planTier: "ultimate",
        myPlanDiscount: "those-who-serve",
      },
      {
        byDevice: [],
        eligible: [],
        blocked: [],
        nearMisses: [],
        pending: [],
        total: 0,
        upTo: 0,
      },
    );
    // 4×$60 = $240 plan, −$20 Those Who Serve
    expect(math.planTotal).toBe(240);
    expect(math.myPlanDiscountMonthly).toBe(20);
    expect(math.verizonMonthlyTotal).toBe(220);
  });

  it("clears Student when the account grows past 2 lines", () => {
    const withStudent = quoteReducer(INITIAL_STATE, {
      type: "set",
      patch: { myPlanDiscount: "student", lines: 2 },
    });
    expect(withStudent.myPlanDiscount).toBe("student");

    const grown = quoteReducer(withStudent, {
      type: "set",
      patch: { lines: 3 },
    });
    expect(grown.myPlanDiscount).toBe("none");
  });
});

describe("myPlan AutoPay existing switch", () => {
  it("charges $5 shortfall per line when switching from grandfathered", () => {
    expect(
      myPlanAutopayShortfallPerLine("upgrade", "grandfathered", "myplan"),
    ).toBe(5);
    expect(
      myPlanAutopayShortfallPerLine("aal", "unknown", "myplan"),
    ).toBe(5);
  });

  it("skips shortfall when already on myPlan or not an existing-account txn", () => {
    expect(myPlanAutopayShortfallPerLine("upgrade", "myplan", "myplan")).toBe(
      0,
    );
    expect(
      myPlanAutopayShortfallPerLine("new-account", "grandfathered", "myplan"),
    ).toBe(0);
    expect(
      myPlanAutopayShortfallPerLine("upgrade", "grandfathered", "simplicity"),
    ).toBe(0);
  });

  it("adds shortfall to the Verizon bill on upgrade from grandfathered", () => {
    const math = computeQuote(
      {
        ...INITIAL_STATE,
        txnType: "upgrade",
        accountPlan: "grandfathered",
        lines: 2,
        linePlans: ["plus", "plus"],
        planTier: "plus",
      },
      {
        byDevice: [],
        eligible: [],
        blocked: [],
        nearMisses: [],
        pending: [],
        total: 0,
        upTo: 0,
      },
    );
    // 2×$70 = $140 worksheet; +$5×2 AutoPay shortfall
    expect(math.planTotal).toBe(140);
    expect(math.autopayShortfallMonthly).toBe(10);
    expect(math.verizonMonthlyTotal).toBe(150);
    expect(
      math.caveats.some((c) => c.includes("grandfathered or unknown")),
    ).toBe(true);
  });

  it("resets accountPlan when switching to new-account", () => {
    const existing = quoteReducer(INITIAL_STATE, {
      type: "set",
      patch: { txnType: "upgrade", accountPlan: "grandfathered" },
    });
    expect(existing.accountPlan).toBe("grandfathered");

    const fresh = quoteReducer(existing, {
      type: "set",
      patch: { txnType: "new-account" },
    });
    expect(fresh.accountPlan).toBe("myplan");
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

  it("prices Simplicity at $30/line with port-in", () => {
    const math = computeQuote(
      base({
        planTier: "simplicity",
        txnType: "new-account",
        portIn: true,
        lines: 3,
      }),
      emptyEngine,
    );
    expect(math.planPerLine).toBe(30);
    expect(math.planTotal).toBe(90);
    expect(math.simplicityDiscountMonthly).toBe(0);
    expect(math.verizonMonthlyTotal).toBe(90);
  });

  it("prices Simplicity at $45/line on upgrade and add-a-line", () => {
    for (const txnType of ["upgrade", "aal"] as const) {
      const math = computeQuote(
        base({
          planTier: "simplicity",
          txnType,
          portIn: true,
          lines: 1,
        }),
        emptyEngine,
      );
      expect(math.planPerLine).toBe(45);
      expect(math.planTotal).toBe(45);
    }
  });

  it("prices Simplicity at $30/line for prepaid-to-postpaid", () => {
    const math = computeQuote(
      base({
        planTier: "simplicity",
        txnType: "pre-to-post",
        portIn: false,
        lines: 1,
      }),
      emptyEngine,
    );
    expect(math.planPerLine).toBe(30);
    expect(math.planTotal).toBe(30);
  });

  it("prices Simplicity at $30/line with uploaded bill", () => {
    const math = computeQuote(
      base({
        planTier: "simplicity",
        portIn: false,
        simplicityBillUploaded: true,
        lines: 2,
      }),
      emptyEngine,
    );
    expect(math.planPerLine).toBe(30);
    expect(math.planTotal).toBe(60);
  });

  it("prices Simplicity at $45/line without port-in or bill upload", () => {
    const math = computeQuote(
      base({
        planTier: "simplicity",
        portIn: false,
        simplicityBillUploaded: false,
        lines: 2,
      }),
      emptyEngine,
    );
    expect(math.planPerLine).toBe(45);
    expect(math.planTotal).toBe(90);
  });

  it("applies Those Who Serve on top of the reduced rate", () => {
    const math = computeQuote(
      base({
        planTier: "simplicity",
        portIn: true,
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
    expect(math.planTotal).toBe(170);
    expect(math.simplicityDiscountMonthly).toBe(0);
  });

  it("states savings monthly and annually from the same breakdown", () => {
    const math = computeQuote(
      base({
        planTier: "simplicity",
        portIn: true,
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
        portIn: true,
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
        portIn: true,
        lines: 3,
        homeInternet: VERIZON_ONE_ID,
      }),
      emptyEngine,
    );
    expect(math.verizonOneMonthly).toBe(130);
  });

  it("puts Simplicity device financing on the Best Buy bill", () => {
    const math = computeQuote(
      base({
        planTier: "simplicity",
        portIn: true,
        lines: 1,
        simplicityFinancingMonths: 24,
        devices: [
          {
            key: "a",
            deviceId: "iphone-17-pro",
            deviceMode: "finance",
            retail: 1200,
            protect: false,
          },
        ],
      }),
      emptyEngine,
    );
    expect(math.verizonDeviceNetMonthly).toBe(0);
    expect(math.bestBuyDeviceNetMonthly).toBe(50);
    expect(math.verizonMonthlyTotal).toBe(30);
    expect(math.bestBuyMonthlyTotal).toBe(50);
    expect(math.monthlyTotal).toBe(80);
    expect(math.financingTermMonths).toBe(24);
  });

  it("lets each Simplicity phone pick its own financing term", () => {
    const math = computeQuote(
      base({
        planFamily: "simplicity",
        planTier: "simplicity",
        linePlans: [],
        portIn: true,
        lines: 2,
        simplicityFinancingMonths: 36,
        devices: [
          {
            key: "a",
            deviceId: "iphone-17",
            deviceMode: "finance",
            financingMonths: 12,
            retail: 600,
            protect: false,
          },
          {
            key: "b",
            deviceId: "iphone-17-pro",
            deviceMode: "finance",
            financingMonths: 24,
            retail: 1200,
            protect: false,
          },
        ],
      }),
      emptyEngine,
    );
    // $600/12 + $1200/24 = $50 + $50 = $100
    expect(math.bestBuyDeviceNetMonthly).toBe(100);
    expect(math.financedByDevice).toHaveLength(2);
    expect(math.financingTermMonths).toBe(24);
  });

  it("puts myPlan device financing on the Verizon bill", () => {
    const math = computeQuote(
      base({
        planTier: "ultimate",
        lines: 1,
        devices: [
          {
            key: "a",
            deviceId: "iphone-17-pro",
            deviceMode: "finance",
            retail: 1099.99,
            protect: false,
          },
        ],
      }),
      emptyEngine,
    );
    expect(math.verizonDeviceNetMonthly).toBeCloseTo(1099.99 / 36, 2);
    expect(math.bestBuyDeviceNetMonthly).toBe(0);
  });

  it("charges nothing for keep-current devices", () => {
    const math = computeQuote(
      base({
        planTier: "simplicity",
        portIn: true,
        lines: 1,
        devices: [
          {
            key: "a",
            deviceId: "iphone-17-pro",
            deviceMode: "keep-current",
            protect: false,
          },
        ],
      }),
      emptyEngine,
    );
    expect(math.deviceNetMonthly).toBe(0);
    expect(math.bestBuyOneTimeTotal).toBe(0);
  });

  it("totals outright phones in Best Buy one-time", () => {
    const math = computeQuote(
      base({
        planTier: "ultimate",
        lines: 1,
        devices: [
          {
            key: "a",
            deviceId: "iphone-17-pro",
            deviceMode: "outright",
            retail: 1099.99,
            protect: false,
          },
        ],
      }),
      emptyEngine,
    );
    expect(math.bestBuyOneTimeTotal).toBe(1099.99);
    expect(math.deviceNetMonthly).toBe(0);
  });

  it("separates protection into the Best Buy total", () => {
    const math = computeQuote(
      base({
        planTier: "ultimate",
        lines: 1,
        devices: [
          {
            key: "a",
            deviceId: "iphone-17-pro",
            deviceMode: "finance",
            retail: 1099.99,
            protect: true,
          },
        ],
      }),
      emptyEngine,
    );
    expect(math.protectionTotal).toBeGreaterThan(0);
    expect(math.bestBuyMonthlyTotal).toBe(math.protectionTotal);
    expect(math.verizonMonthlyTotal).toBeCloseTo(
      math.planTotal + math.verizonDeviceNetMonthly,
      2,
    );
    expect(math.monthlyTotal).toBe(
      math.verizonMonthlyTotal + math.bestBuyMonthlyTotal,
    );
  });

  it("warns that the Total membership has to stay active", () => {
    const math = computeQuote(
      base({
        membership: "total",
        devices: [
          { key: "a", deviceId: "iphone-17-pro", deviceMode: "finance", retail: 1099.99, protect: true },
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

  it("charges no activation when every line keeps their current phone", () => {
    const math = computeQuote(
      base({
        planTier: "ultimate",
        txnType: "new-account",
        lines: 2,
        devices: [
          { key: "a", deviceId: "iphone-17-pro", deviceMode: "keep-current", protect: false },
          { key: "b", deviceId: "iphone-17", deviceMode: "keep-current", protect: false },
        ],
      }),
      emptyEngine,
    );
    expect(math.activationTotal).toBe(0);
  });

  it("charges activation only on lines financing or buying outright", () => {
    const math = computeQuote(
      base({
        planTier: "plus",
        txnType: "new-account",
        lines: 2,
        devices: [
          { key: "a", deviceId: "iphone-17-pro", deviceMode: "finance", retail: 1099.99, protect: false },
          { key: "b", deviceId: "iphone-17", deviceMode: "keep-current", protect: false },
        ],
      }),
      emptyEngine,
    );
    expect(math.activationTotal).toBe(40);
  });

  it("charges upgrade fees per new phone on upgrade transactions", () => {
    const math = computeQuote(
      base({
        planTier: "welcome",
        txnType: "upgrade",
        lines: 1,
        devices: [
          { key: "a", deviceId: "iphone-17-pro", deviceMode: "finance", retail: 1099.99, protect: false },
        ],
      }),
      emptyEngine,
    );
    expect(math.activationTotal).toBe(40);
  });

  it("waives activation and upgrade fees on Simplicity", () => {
    const math = computeQuote(
      base({
        planTier: "simplicity",
        txnType: "new-account",
        portIn: true,
        lines: 1,
        devices: [
          { key: "a", deviceId: "iphone-17-pro", deviceMode: "finance", retail: 1200, protect: false },
        ],
      }),
      emptyEngine,
    );
    expect(math.activationTotal).toBe(0);
    expect(math.caveats).toContain("Simplicity has no activation or upgrade fees.");
  });
});

describe("the Simplicity discount reducer", () => {
  it("toggles Those Who Serve on and off", () => {
    const withDiscount = quoteReducer(INITIAL_STATE, {
      type: "toggleSimplicityDiscount",
      id: "those-who-serve",
    });
    expect(withDiscount.simplicityDiscounts).toEqual(["those-who-serve"]);
    expect(
      simplicityPerLine(
        withDiscount.simplicityDiscounts,
        "new-account",
        true,
        false,
      ),
    ).toBe(27);

    const cleared = quoteReducer(withDiscount, {
      type: "toggleSimplicityDiscount",
      id: "those-who-serve",
    });
    expect(cleared.simplicityDiscounts).toEqual([]);
  });
});

describe("plan family toggle", () => {
  it("can switch from Simplicity back to myPlans", () => {
    const onSimplicity = quoteReducer(INITIAL_STATE, {
      type: "set",
      patch: { planFamily: "simplicity" },
    });
    expect(onSimplicity.planFamily).toBe("simplicity");
    expect(onSimplicity.planTier).toBe("simplicity");
    expect(onSimplicity.linePlans).toEqual([]);

    const back = quoteReducer(onSimplicity, {
      type: "set",
      patch: { planFamily: "myplan" },
    });
    expect(back.planFamily).toBe("myplan");
    expect(back.planTier).not.toBe("simplicity");
    expect(back.linePlans).toHaveLength(back.lines);
  });

  it("applies a near-miss plan change to only that line", () => {
    const start = quoteReducer(INITIAL_STATE, {
      type: "set",
      patch: {
        lines: 3,
        linePlans: ["welcome", "welcome", "welcome"],
        planFamily: "myplan",
        devices: [
          {
            key: "line-0",
            deviceId: "iphone-17",
            deviceMode: "finance",
            role: "line",
            lineIndex: 0,
            planTier: "welcome",
            retail: 829.99,
          },
          {
            key: "line-1",
            deviceId: "iphone-17",
            deviceMode: "finance",
            role: "line",
            lineIndex: 1,
            planTier: "welcome",
            retail: 829.99,
          },
          {
            key: "line-2",
            deviceId: "iphone-17",
            deviceMode: "keep-current",
            role: "line",
            lineIndex: 2,
            planTier: "welcome",
          },
        ],
      },
    });

    const next = quoteReducer(start, {
      type: "applyNearMiss",
      miss: {
        promo: { id: "demo", title: "Demo", ost: "1", category: "trade", channels: ["omni"], endingSoon: false, verified: true, requires: { txnTypes: ["upgrade"], planTiers: ["ultimate"] }, value: () => null },
        deviceKey: "line-0",
        reason: { kind: "plan-tier", need: ["ultimate", "plus"], got: "welcome" },
        valueIfUnblocked: 500,
        fix: "Move to Plus",
      },
    });

    expect(next.devices.find((d) => d.key === "line-0")?.planTier).toBe("plus");
    expect(next.devices.find((d) => d.key === "line-1")?.planTier).toBe("welcome");
    expect(next.linePlans).toEqual(["plus", "welcome", "welcome"]);
    expect(next.appliedPromos).toContain("line-0::demo");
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

describe("connected-device (tablet/watch) pricing", () => {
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

  it("applies 50% to all connected lines on Simplicity", () => {
    expect(
      priceConnectedDevices({
        phonePlan: "simplicity",
        tabletPlan: "plus",
        watchCount: 1,
        tabletCount: 0,
      }),
    ).toMatchObject({ monthly: 7.5, gross: 15, discount: 7.5 });

    expect(
      priceConnectedDevices({
        phonePlan: "simplicity",
        tabletPlan: "plus",
        watchCount: 0,
        tabletCount: 1,
      }),
    ).toMatchObject({ monthly: 25, gross: 50, discount: 25 });
  });

  it("gives Plus one seat and Welcome none", () => {
    expect(
      priceConnectedDevices({
        phonePlan: "plus",
        tabletPlan: "unlimited",
        watchCount: 1,
        tabletCount: 0,
      }).monthly,
    ).toBe(7.5);

    expect(
      priceConnectedDevices({
        phonePlan: "welcome",
        tabletPlan: "unlimited",
        watchCount: 1,
        tabletCount: 0,
      }).monthly,
    ).toBe(15);
  });

  it("uses Ultimate seats on watches first, then tablets at full rate", () => {
    const priced = priceConnectedDevices({
      phonePlan: "ultimate",
      tabletPlan: "plus",
      watchCount: 2,
      tabletCount: 1,
    });
    expect(priced.monthly).toBe(65); // 7.5 + 7.5 + 50
    expect(priced.lines.map((l) => l.billed)).toEqual([7.5, 7.5, 50]);
    expect(priced.lines.every((l, i) => (i < 2 ? l.discounted : !l.discounted))).toBe(
      true,
    );
  });

  it("acceptance: Simplicity port-in + 1 phone line + 1 watch = $37.50 service", () => {
    const math = computeQuote(
      base({
        planTier: "simplicity",
        portIn: true,
        lines: 1,
        watchLines: 1,
        devices: [
          {
            key: "phone",
            deviceId: "iphone-17",
            deviceMode: "keep-current",
            protect: false,
          },
          {
            key: "watch",
            deviceId: "galaxy-watch8",
            deviceMode: "finance",
            retail: 300,
            protect: false,
          },
        ],
      }),
      emptyEngine,
    );

    expect(math.planTotal).toBe(30);
    expect(math.connectedMonthly).toBe(7.5);
    expect(math.connectedGrossMonthly).toBe(15);
    // Service only — phone plan + connected (device DPP is separate).
    expect(math.planTotal + math.connectedMonthly).toBe(37.5);
    expect(math.verizonMonthlyTotal).not.toBe(45);
    expect(math.verizonMonthlyTotal).not.toBe(60);
    // Must not treat the watch as a second smartphone line ($60).
    expect(math.planTotal).not.toBe(60);
  });

  it("does not price tablets off the phone per-line table", () => {
    const math = computeQuote(
      base({
        planTier: "simplicity",
        portIn: true,
        lines: 1,
        tabletLines: 1,
        tabletPlanTier: "plus",
        devices: [
          {
            key: "tab",
            deviceId: "galaxy-tab-s10-fe",
            deviceMode: "keep-current",
            protect: false,
          },
        ],
      }),
      emptyEngine,
    );
    expect(math.planTotal).toBe(30);
    expect(math.connectedMonthly).toBe(25);
    expect(math.verizonMonthlyTotal).toBe(55);
  });
});
