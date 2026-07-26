import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { INITIAL_STATE } from "@/lib/quote/state";
import {
  type QuoteSnapshot,
  deleteQuote,
  getQuote,
  listQuotes,
  saveQuote,
  updateQuote,
} from "@/lib/quotes/store";

/**
 * The secret key bypasses row level security, so the `.eq("rep", …)` filter in
 * the store is the only thing keeping one rep out of another's pipeline. These
 * tests exist to make removing it fail loudly.
 */

interface Call {
  method: string;
  args: unknown[];
}

function stubClient(result: { data?: unknown; error?: { message: string } }) {
  const calls: Call[] = [];
  const record = (method: string, ...args: unknown[]) => {
    calls.push({ method, args });
    return chain;
  };

  const response = {
    data: result.data ?? null,
    error: result.error ?? null,
  };

  const chain = {
    insert: (...a: unknown[]) => record("insert", ...a),
    select: (...a: unknown[]) => record("select", ...a),
    update: (...a: unknown[]) => record("update", ...a),
    eq: (...a: unknown[]) => record("eq", ...a),
    order: (...a: unknown[]) => record("order", ...a),
    delete: (...a: unknown[]) => record("delete", ...a),
    single: () => Promise.resolve(response),
    maybeSingle: () => Promise.resolve(response),
    limit: (...a: unknown[]) => {
      record("limit", ...a);
      return Promise.resolve(response);
    },
    then: (resolve: (value: typeof response) => unknown) =>
      Promise.resolve(response).then(resolve),
  };

  const client = {
    from: (table: string) => {
      calls.push({ method: "from", args: [table] });
      return chain;
    },
  } as unknown as SupabaseClient;

  return { client, calls };
}

const snapshot: QuoteSnapshot = {
  planLabel: "Unlimited Ultimate",
  lines: 2,
  monthlyTotal: 155,
  savingsMonthly: 20,
  savingsAnnual: 240,
  promoTotal: 830,
  firstBillLow: 195,
  firstBillHigh: 350,
  deviceNames: ["iPhone 17"],
};

const row = {
  id: "11111111-1111-1111-1111-111111111111",
  rep: "jake",
  created_at: "2026-07-25T21:00:00Z",
  as_of: "2026-07-25",
  customer_label: "Dana",
  outcome: "pending" as const,
  phone: "5551234567",
  follow_up_at: "2026-07-28",
  state: INITIAL_STATE,
  snapshot,
};

describe("saveQuote", () => {
  it("writes the rep from the session, not from the payload", async () => {
    const { client, calls } = stubClient({ data: row });

    await saveQuote(
      { rep: "jake", asOf: "2026-07-25", state: INITIAL_STATE, snapshot },
      client,
    );

    const insert = calls.find((c) => c.method === "insert");
    expect((insert?.args[0] as Record<string, unknown>).rep).toBe("jake");
  });

  it("maps the row back into camelCase", async () => {
    const { client } = stubClient({ data: row });
    const result = await saveQuote(
      { rep: "jake", asOf: "2026-07-25", state: INITIAL_STATE, snapshot },
      client,
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.createdAt).toBe("2026-07-25T21:00:00Z");
    expect(result.data.customerLabel).toBe("Dana");
    expect(result.data.outcome).toBe("pending");
    expect(result.data.phone).toBe("5551234567");
    expect(result.data.snapshot.monthlyTotal).toBe(155);
  });

  it("turns a blank label into null rather than an empty string", async () => {
    const { client, calls } = stubClient({ data: row });
    await saveQuote(
      {
        rep: "jake",
        asOf: "2026-07-25",
        customerLabel: "   ",
        state: INITIAL_STATE,
        snapshot,
      },
      client,
    );

    const insert = calls.find((c) => c.method === "insert");
    expect((insert?.args[0] as Record<string, unknown>).customer_label).toBeNull();
  });

  it("reports the database error instead of throwing", async () => {
    const { client } = stubClient({ error: { message: "permission denied" } });
    const result = await saveQuote(
      { rep: "jake", asOf: "2026-07-25", state: INITIAL_STATE, snapshot },
      client,
    );
    expect(result).toEqual({ ok: false, error: "permission denied" });
  });

  it("fails cleanly when Supabase is not configured", async () => {
    const result = await saveQuote(
      { rep: "jake", asOf: "2026-07-25", state: INITIAL_STATE, snapshot },
      null,
    );
    expect(result.ok).toBe(false);
  });
});

describe("listQuotes", () => {
  it("always filters by rep", async () => {
    const { client, calls } = stubClient({ data: [row] });
    await listQuotes("jake", 10, client);

    const eq = calls.find((c) => c.method === "eq");
    expect(eq?.args).toEqual(["rep", "jake"]);
  });

  it("returns newest first", async () => {
    const { client, calls } = stubClient({ data: [row] });
    await listQuotes("jake", 10, client);

    const order = calls.find((c) => c.method === "order");
    expect(order?.args[0]).toBe("created_at");
    expect((order?.args[1] as { ascending: boolean }).ascending).toBe(false);
  });
});

describe("getQuote", () => {
  it("scopes the lookup to the rep", async () => {
    const { client, calls } = stubClient({ data: row });
    await getQuote("jake", row.id, client);

    const eqs = calls.filter((c) => c.method === "eq").map((c) => c.args);
    expect(eqs).toContainEqual(["rep", "jake"]);
    expect(eqs).toContainEqual(["id", row.id]);
  });
});

describe("updateQuote", () => {
  it("writes outcome and contact fields", async () => {
    const updated = { ...row, outcome: "fulfilled" };
    const { client, calls } = stubClient({ data: updated });

    await updateQuote("jake", row.id, { outcome: "fulfilled" }, client);

    const update = calls.find((c) => c.method === "update");
    expect((update?.args[0] as Record<string, unknown>).outcome).toBe("fulfilled");
  });
});

describe("deleteQuote", () => {
  it("scopes the delete to the rep as well as the id", async () => {
    const { client, calls } = stubClient({ data: null });
    await deleteQuote("jake", row.id, client);

    const eqs = calls.filter((c) => c.method === "eq").map((c) => c.args);
    expect(eqs).toContainEqual(["rep", "jake"]);
    expect(eqs).toContainEqual(["id", row.id]);
  });
});
