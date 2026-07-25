import { type SupabaseClient, createClient } from "@supabase/supabase-js";
import { supabaseStatus } from "./config";

/**
 * Server-only Supabase client.
 *
 * Never import this from a client component. It is keyed with the secret key,
 * which bypasses row level security, and the whole security model rests on that
 * key staying on the server. `lib/supabase/config.ts` reads it from an
 * un-prefixed env var precisely so Next cannot inline it into a browser bundle.
 */
let cached: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient | null {
  if (cached) return cached;

  const status = supabaseStatus();
  if (status.kind !== "ready") return null;

  cached = createClient(status.url, status.key, {
    auth: {
      // There is no Supabase user here. The rep is identified by our own signed
      // cookie, so token refresh and session storage are just moving parts that
      // would break in a serverless function.
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  return cached;
}

/** PostgREST cannot find the table; Postgres says the relation is undefined. */
const MISSING_TABLE_CODES = new Set(["PGRST205", "42P01"]);

const MISSING_TABLE_MESSAGE =
  "Connected, but the saved_quotes table does not exist. Run supabase/migrations/20260725210000_saved_quotes.sql in the SQL editor.";

/**
 * Cheap round trip to prove the credentials and the schema are both real.
 *
 * `limit(0)` asks for the exact count and no rows, so this never pulls customer
 * data back. It is deliberately a GET rather than a `head: true` count: PostgREST
 * reports a missing table as a 404 whose body carries the error code, and a HEAD
 * response has no body, so supabase-js surfaces no error at all and the check
 * cheerfully reports a healthy connection to a table that isn't there.
 */
export async function pingSupabase(): Promise<
  { ok: true; quotes: number } | { ok: false; error: string }
> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, error: "Supabase is not configured." };

  const { count, error } = await supabase
    .from("saved_quotes")
    .select("id", { count: "exact" })
    .limit(0);

  if (error) {
    return {
      ok: false,
      error: MISSING_TABLE_CODES.has(error.code ?? "")
        ? MISSING_TABLE_MESSAGE
        : error.message,
    };
  }

  if (count === null) {
    return { ok: false, error: "Connected, but the row count came back empty." };
  }

  return { ok: true, quotes: count };
}
