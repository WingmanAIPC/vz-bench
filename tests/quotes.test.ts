import { describe, expect, it } from "vitest";
import { INITIAL_STATE } from "@/lib/quote/state";
import {
  parseAsOf,
  parseFollowUpAt,
  parseOutcome,
  parsePhone,
  parseQuoteState,
  parseSnapshot,
} from "@/lib/quotes/validate";

describe("parseQuoteState", () => {
  it("round-trips a real state unchanged", () => {
    const state = {
      ...INITIAL_STATE,
      lines: 3,
      planFamily: "simplicity" as const,
      linePlans: [] as const,
      planTier: "simplicity" as const,
      currentCarrier: "AT&T",
      currentBill: 180,
      simplicityDiscounts: ["switch-save"],
      homeInternet: "5g-home-plus",
      devices: [
        {
          key: "a",
          deviceId: "iphone-17-pro",
          deviceMode: "finance" as const,
          retail: 1099.99,
          protect: true,
        },
      ],
    };
    expect(parseQuoteState(JSON.parse(JSON.stringify(state)))).toEqual(state);
  });

  it("rejects anything that is not an object", () => {
    for (const bad of [null, undefined, 7, "state", [1, 2]]) {
      expect(parseQuoteState(bad)).toBeNull();
    }
  });

  it("falls back rather than storing an unknown plan or channel", () => {
    const parsed = parseQuoteState({
      planTier: "enterprise",
      channel: "carrier-pigeon",
      txnType: "barter",
      protectionLevel: "platinum",
      membership: "diamond",
    });
    expect(parsed?.planTier).toBe(INITIAL_STATE.planTier);
    expect(parsed?.channel).toBe(INITIAL_STATE.channel);
    expect(parsed?.txnType).toBe(INITIAL_STATE.txnType);
    expect(parsed?.protectionLevel).toBe(INITIAL_STATE.protectionLevel);
    expect(parsed?.membership).toBe(INITIAL_STATE.membership);
  });

  it("drops junk out of the device list instead of keeping it", () => {
    const parsed = parseQuoteState({
      devices: [
        { deviceId: "iphone-17", retail: 829.99 },
        { nope: true },
        "not a device",
        null,
        { deviceId: "", retail: 5 },
      ],
    });
    expect(parsed?.devices).toHaveLength(1);
    expect(parsed?.devices[0].deviceId).toBe("iphone-17");
  });

  it("strips fields it does not recognise", () => {
    const parsed = parseQuoteState({
      planTier: "welcome",
      evil: "<script>alert(1)</script>",
      devices: [{ deviceId: "iphone-17", evil: "payload" }],
    });
    expect(parsed).not.toHaveProperty("evil");
    expect(parsed?.devices[0]).not.toHaveProperty("evil");
  });

  it("clamps line counts and prices to something sane", () => {
    expect(parseQuoteState({ lines: 9999 })?.lines).toBe(30);
    expect(parseQuoteState({ lines: -4 })?.lines).toBe(1);
    expect(parseQuoteState({ lines: Number.NaN })?.lines).toBe(
      INITIAL_STATE.lines,
    );
    expect(
      parseQuoteState({ devices: [{ deviceId: "x", retail: 1e12 }] })?.devices[0]
        .retail,
    ).toBe(100_000);
    expect(
      parseQuoteState({ devices: [{ deviceId: "x", retail: -50 }] })?.devices[0]
        .retail,
    ).toBeUndefined();
  });

  it("caps how many devices and list entries a payload can carry", () => {
    const many = Array.from({ length: 500 }, () => ({ deviceId: "iphone-17" }));
    expect(parseQuoteState({ devices: many })?.devices.length).toBe(20);

    const perks = Array.from({ length: 500 }, (_, i) => `perk-${i}`);
    expect(parseQuoteState({ perks })?.perks.length).toBe(100);
  });

  it("only accepts trade tiers 1 and 2", () => {
    expect(
      parseQuoteState({ devices: [{ deviceId: "x", tradeTier: 3 }] })?.devices[0]
        .tradeTier,
    ).toBeUndefined();
    expect(
      parseQuoteState({ devices: [{ deviceId: "x", tradeTier: 2 }] })?.devices[0]
        .tradeTier,
    ).toBe(2);
  });
});

describe("parseSnapshot", () => {
  it("keeps the quoted totals", () => {
    const snapshot = parseSnapshot({
      planLabel: "Simplicity",
      lines: 2,
      monthlyTotal: 115.67,
      savingsMonthly: 51,
      savingsAnnual: 612,
      promoTotal: 1830,
      firstBillLow: 195.67,
      firstBillHigh: 311.33,
      deviceNames: ["iPhone 17 Pro"],
    });
    expect(snapshot?.monthlyTotal).toBe(115.67);
    expect(snapshot?.savingsAnnual).toBe(612);
    expect(snapshot?.deviceNames).toEqual(["iPhone 17 Pro"]);
  });

  it("turns unusable totals into zero rather than NaN", () => {
    const snapshot = parseSnapshot({ monthlyTotal: "lots", savingsAnnual: null });
    expect(snapshot?.monthlyTotal).toBe(0);
    expect(snapshot?.savingsAnnual).toBe(0);
  });

  it("rejects a non-object", () => {
    expect(parseSnapshot("nope")).toBeNull();
  });
});

describe("parseAsOf", () => {
  it("accepts an ISO date", () => {
    expect(parseAsOf("2026-07-25")).toBe("2026-07-25");
  });

  it("falls back to today for anything else", () => {
    const today = new Date().toISOString().slice(0, 10);
    for (const bad of ["yesterday", "2026/07/25", "", null, 20260725]) {
      expect(parseAsOf(bad)).toBe(today);
    }
  });
});

describe("parseOutcome", () => {
  it("accepts known outcomes", () => {
    expect(parseOutcome("fulfilled")).toBe("fulfilled");
    expect(parseOutcome("never_came_back")).toBe("never_came_back");
  });

  it("rejects unknown values", () => {
    expect(parseOutcome("sold")).toBeNull();
    expect(parseOutcome(7)).toBeNull();
  });
});

describe("parsePhone", () => {
  it("keeps a plausible number", () => {
    expect(parsePhone("(555) 123-4567")).toBe("(555) 123-4567");
  });

  it("rejects too few digits", () => {
    expect(parsePhone("12345")).toBeNull();
    expect(parsePhone("")).toBeNull();
    expect(parsePhone(null)).toBeNull();
  });
});

describe("parseFollowUpAt", () => {
  it("accepts ISO dates and rejects junk", () => {
    expect(parseFollowUpAt("2026-08-01")).toBe("2026-08-01");
    expect(parseFollowUpAt("tomorrow")).toBeNull();
  });
});
