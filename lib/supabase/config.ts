/**
 * Which Supabase credentials are present, and whether they are enough to store
 * customer data safely.
 *
 * This app authenticates reps with a PIN and its own signed cookie, not with
 * Supabase Auth. Postgres therefore only ever sees the `anon` role, so row
 * level security has no identity to key a policy on. That has a consequence
 * worth being blunt about:
 *
 *   A publishable key is designed to ship to the browser. If RLS were opened up
 *   far enough for that key to read or write saved quotes, then anyone holding
 *   the key — which is to say, anyone — could read every customer's name,
 *   carrier and bill. If RLS is left closed, the publishable key cannot do
 *   anything at all.
 *
 * There is no middle setting. So writes require a secret key, used only from
 * server code, against a table with RLS on and no policies. The secret key
 * bypasses RLS; nothing else reaches the table.
 */

export type SupabaseStatus =
  /** Secret key present. Saved quotes work. */
  | { kind: "ready"; url: string; key: string }
  /** URL present but only a browser-safe key, which cannot be trusted with PII. */
  | { kind: "needs-secret-key"; url: string }
  /** Nothing configured. The app runs fine, just without saved quotes. */
  | { kind: "not-configured" };

/**
 * The URL is not a secret, so either spelling is fine. The key very much is,
 * which is why only the un-prefixed name is read.
 */
function readUrl(): string | undefined {
  return (
    process.env.SUPABASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
    undefined
  );
}

function readSecretKey(): string | undefined {
  return (
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    // What the dashboard called it before the publishable/secret rename.
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    undefined
  );
}

function readPublishableKey(): string | undefined {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    undefined
  );
}

export function supabaseStatus(): SupabaseStatus {
  const url = readUrl();
  if (!url) return { kind: "not-configured" };

  const secret = readSecretKey();
  if (secret) return { kind: "ready", url, key: secret };

  if (readPublishableKey()) return { kind: "needs-secret-key", url };

  return { kind: "not-configured" };
}

export function isSupabaseReady(): boolean {
  return supabaseStatus().kind === "ready";
}

/** Shown in Settings and by the health route, so the fix is never a mystery. */
export function supabaseStatusMessage(status: SupabaseStatus): string {
  switch (status.kind) {
    case "ready":
      return "Connected. Quotes are saved to your Supabase project.";
    case "needs-secret-key":
      return "A publishable key is set, but that key is meant to be public and cannot be trusted with customer names and bills. Add SUPABASE_SECRET_KEY from the Supabase dashboard under Project Settings → API keys.";
    case "not-configured":
      return "Not configured. The app works without it; quotes just live on this device.";
  }
}
