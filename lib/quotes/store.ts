import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase/server";
import type { QuoteState } from "@/lib/quote/state";

/**
 * The numbers as they were quoted, frozen at save time.
 *
 * Recomputing a saved quote later does not reproduce it, because the promo
 * table moves every week. The rep needs to see what they actually promised, so
 * that is stored rather than derived.
 */
export interface QuoteSnapshot {
  planLabel: string;
  lines: number;
  monthlyTotal: number;
  savingsMonthly: number;
  savingsAnnual: number;
  promoTotal: number;
  firstBillLow: number;
  firstBillHigh: number;
  deviceNames: string[];
}

export interface SavedQuote {
  id: string;
  rep: string;
  createdAt: string;
  asOf: string;
  customerLabel: string | null;
  state: QuoteState;
  snapshot: QuoteSnapshot;
}

export interface SaveQuoteInput {
  rep: string;
  asOf: string;
  customerLabel?: string;
  state: QuoteState;
  snapshot: QuoteSnapshot;
}

/** Postgres row shape, kept separate from the camelCase app type. */
interface QuoteRow {
  id: string;
  rep: string;
  created_at: string;
  as_of: string;
  customer_label: string | null;
  state: QuoteState;
  snapshot: QuoteSnapshot;
}

function toSavedQuote(row: QuoteRow): SavedQuote {
  return {
    id: row.id,
    rep: row.rep,
    createdAt: row.created_at,
    asOf: row.as_of,
    customerLabel: row.customer_label,
    state: row.state,
    snapshot: row.snapshot,
  };
}

export type StoreResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

/**
 * The client is a parameter so tests can prove the rep scoping below without a
 * live database. Production always takes the default.
 */
export async function saveQuote(
  input: SaveQuoteInput,
  client: SupabaseClient | null = getSupabase(),
): Promise<StoreResult<SavedQuote>> {
  const supabase = client;
  if (!supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const { data, error } = await supabase
    .from("saved_quotes")
    .insert({
      rep: input.rep,
      as_of: input.asOf,
      customer_label: input.customerLabel?.trim() || null,
      state: input.state,
      snapshot: input.snapshot,
    })
    .select()
    .single();

  if (error) return { ok: false, error: error.message };
  return { ok: true, data: toSavedQuote(data as QuoteRow) };
}

/**
 * Scoped to the rep every time. The secret key bypasses row level security, so
 * this `eq` is the only thing keeping one rep out of another's pipeline — it is
 * not an optimisation and must not be dropped.
 */
export async function listQuotes(
  rep: string,
  limit = 50,
  client: SupabaseClient | null = getSupabase(),
): Promise<StoreResult<SavedQuote[]>> {
  const supabase = client;
  if (!supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const { data, error } = await supabase
    .from("saved_quotes")
    .select()
    .eq("rep", rep)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) return { ok: false, error: error.message };
  return { ok: true, data: (data as QuoteRow[]).map(toSavedQuote) };
}

export async function deleteQuote(
  rep: string,
  id: string,
  client: SupabaseClient | null = getSupabase(),
): Promise<StoreResult<null>> {
  const supabase = client;
  if (!supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const { error } = await supabase
    .from("saved_quotes")
    .delete()
    .eq("rep", rep)
    .eq("id", id);

  if (error) return { ok: false, error: error.message };
  return { ok: true, data: null };
}
