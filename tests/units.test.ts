import { describe, expect, it } from "vitest";
import { INITIAL_STATE } from "@/lib/quote/state";
import type { SavedQuote } from "@/lib/quotes/store";
import { estimateUnits, isInMonth, quotePreTax } from "@/lib/quotes/units";

const baseQuote = (): SavedQuote => ({
  id: "1",
  rep: "jake",
  createdAt: "2026-07-15T12:00:00Z",
  asOf: "2026-07-15",
  customerLabel: "Test",
  outcome: "pending",
  phone: null,
  followUpAt: null,
  state: INITIAL_STATE,
  snapshot: {
    planLabel: "Ultimate",
    lines: 1,
    monthlyTotal: 100,
    savingsMonthly: 0,
    savingsAnnual: 0,
    promoTotal: 0,
    firstBillLow: 100,
    firstBillHigh: 100,
    deviceNames: [],
  },
});

describe("estimateUnits", () => {
  it("counts a new smartphone line", () => {
    const units = estimateUnits({
      ...INITIAL_STATE,
      txnType: "new-account",
      devices: [
        { key: "a", deviceId: "iphone-17", deviceMode: "finance", protect: false },
      ],
    });
    expect(units.preTaxTotal).toBe(30);
    expect(units.lines[0].type).toBe("smartphone-new");
  });

  it("counts home internet separately", () => {
    const units = estimateUnits({
      ...INITIAL_STATE,
      homeInternet: "5g-home-plus",
    });
    expect(units.preTaxTotal).toBe(20);
  });

  it("uses upgrade rate for upgrade transactions", () => {
    const units = estimateUnits({
      ...INITIAL_STATE,
      txnType: "upgrade",
      devices: [
        { key: "a", deviceId: "iphone-17", deviceMode: "finance", protect: false },
      ],
    });
    expect(units.preTaxTotal).toBe(10);
  });
});

describe("quotePreTax", () => {
  it("derives from stored state", () => {
    const quote = baseQuote();
    quote.state = {
      ...INITIAL_STATE,
      txnType: "aal",
      devices: [
        { key: "a", deviceId: "iphone-17", deviceMode: "finance", protect: false },
      ],
    };
    expect(quotePreTax(quote)).toBe(30);
  });
});

describe("isInMonth", () => {
  it("matches year-month prefix", () => {
    expect(isInMonth("2026-07-15T12:00:00Z", "2026-07")).toBe(true);
    expect(isInMonth("2026-07-15T12:00:00Z", "2026-06")).toBe(false);
  });
});
