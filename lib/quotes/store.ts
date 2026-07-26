import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase/server";
import type { QuoteState } from "@/lib/quote/state";
import type { QuoteOutcome } from "./outcome";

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
  outcome: QuoteOutcome;
  phone: string | null;
  followUpAt: string | null;
  state: QuoteState;
  snapshot: QuoteSnapshot;
}

export interface SaveQuoteInput {
  rep: string;
  asOf: string;
  customerLabel?: string;
  phone?: string;
  state: QuoteState;
  snapshot: QuoteSnapshot;
}

export interface UpdateQuoteInput {
  customerLabel?: string | null;
  outcome?: QuoteOutcome;
  phone?: string | null;
  followUpAt?: string | null;
}

/** Postgres row shape, kept separate from the camelCase app type. */
interface QuoteRow {
  id: string;
  rep: string;
  created_at: string;
  as_of: string;
  customer_label: string | null;
  outcome: QuoteOutcome;
  phone: string | null;
  follow_up_at: string | null;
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
    outcome: row.outcome ?? "pending",
    phone: row.phone,
    followUpAt: row.follow_up_at,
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
      phone: input.phone?.trim() || null,
      outcome: "pending",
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

export async function getQuote(
  rep: string,
  id: string,
  client: SupabaseClient | null = getSupabase(),
): Promise<StoreResult<SavedQuote | null>> {
  const supabase = client;
  if (!supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const { data, error } = await supabase
    .from("saved_quotes")
    .select()
    .eq("rep", rep)
    .eq("id", id)
    .maybeSingle();

  if (error) return { ok: false, error: error.message };
  if (!data) return { ok: true, data: null };
  return { ok: true, data: toSavedQuote(data as QuoteRow) };
}

export async function updateQuote(
  rep: string,
  id: string,
  patch: UpdateQuoteInput,
  client: SupabaseClient | null = getSupabase(),
): Promise<StoreResult<SavedQuote>> {
  const supabase = client;
  if (!supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const row: Record<string, unknown> = {};
  if ("customerLabel" in patch) {
    row.customer_label = patch.customerLabel?.trim() || null;
  }
  if ("outcome" in patch && patch.outcome !== undefined) {
    row.outcome = patch.outcome;
  }
  if ("phone" in patch) {
    row.phone = patch.phone?.trim() || null;
  }
  if ("followUpAt" in patch) {
    row.follow_up_at = patch.followUpAt || null;
  }

  if (Object.keys(row).length === 0) {
    return { ok: false, error: "Nothing to update." };
  }

  const { data, error } = await supabase
    .from("saved_quotes")
    .update(row)
    .eq("rep", rep)
    .eq("id", id)
    .select()
    .single();

  if (error) return { ok: false, error: error.message };
  return { ok: true, data: toSavedQuote(data as QuoteRow) };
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
