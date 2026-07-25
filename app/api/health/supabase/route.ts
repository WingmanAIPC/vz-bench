import { NextResponse } from "next/server";
import { currentRep } from "@/lib/auth/server";
import { supabaseStatus, supabaseStatusMessage } from "@/lib/supabase/config";
import { pingSupabase } from "@/lib/supabase/server";

/**
 * Answers "is it actually wired up" without making anyone read a log. Behind
 * the PIN gate, and it never echoes the key back.
 */
export async function GET() {
  const rep = await currentRep();
  if (!rep) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const status = supabaseStatus();
  const message = supabaseStatusMessage(status);

  if (status.kind !== "ready") {
    return NextResponse.json(
      { connected: false, status: status.kind, message },
      { status: 200 },
    );
  }

  const ping = await pingSupabase();

  return NextResponse.json({
    connected: ping.ok,
    status: status.kind,
    // Host only. The project ref is not a secret, but the key is and is never
    // included here.
    project: new URL(status.url).host,
    message: ping.ok ? message : ping.error,
    savedQuotes: ping.ok ? ping.quotes : undefined,
  });
}
