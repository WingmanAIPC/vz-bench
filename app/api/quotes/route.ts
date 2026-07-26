import { NextResponse } from "next/server";
import { currentRep } from "@/lib/auth/server";
import { listQuotes, saveQuote } from "@/lib/quotes/store";
import { parseAsOf, parsePhone, parseQuoteState, parseSnapshot } from "@/lib/quotes/validate";
import { supabaseStatus, supabaseStatusMessage } from "@/lib/supabase/config";

/**
 * The rep is taken from the session, never from the request body. A rep id in
 * the payload would let anyone file quotes under someone else's name, and the
 * board is going to be built on this table.
 */
export async function POST(request: Request) {
  const rep = await currentRep();
  if (!rep) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const status = supabaseStatus();
  if (status.kind !== "ready") {
    return NextResponse.json(
      { error: supabaseStatusMessage(status) },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Malformed request." }, { status: 400 });
  }

  const payload = body as Record<string, unknown>;
  const state = parseQuoteState(payload?.state);
  const snapshot = parseSnapshot(payload?.snapshot);

  if (!state || !snapshot) {
    return NextResponse.json(
      { error: "That quote is missing its plan or its totals." },
      { status: 400 },
    );
  }

  const result = await saveQuote({
    rep: rep.id,
    asOf: parseAsOf(payload?.asOf),
    customerLabel:
      typeof payload?.customerLabel === "string"
        ? payload.customerLabel.slice(0, 120)
        : undefined,
    phone: parsePhone(payload?.phone) ?? undefined,
    state,
    snapshot,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 500 });
  }

  return NextResponse.json({ quote: result.data }, { status: 201 });
}

export async function GET() {
  const rep = await currentRep();
  if (!rep) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const status = supabaseStatus();
  if (status.kind !== "ready") {
    return NextResponse.json({ quotes: [], configured: false });
  }

  const result = await listQuotes(rep.id);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 500 });
  }

  return NextResponse.json({ quotes: result.data, configured: true });
}
