import { NextResponse } from "next/server";
import { currentRep } from "@/lib/auth/server";
import { deleteQuote, getQuote, updateQuote } from "@/lib/quotes/store";
import {
  parseFollowUpAt,
  parseOutcome,
  parsePhone,
} from "@/lib/quotes/validate";
import { supabaseStatus, supabaseStatusMessage } from "@/lib/supabase/config";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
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

  const { id } = await context.params;
  const result = await getQuote(rep.id, id);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 500 });
  }
  if (!result.data) {
    return NextResponse.json({ error: "Quote not found." }, { status: 404 });
  }

  return NextResponse.json({ quote: result.data });
}

export async function PATCH(request: Request, context: RouteContext) {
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
  const patch: Parameters<typeof updateQuote>[2] = {};

  if ("customerLabel" in payload) {
    patch.customerLabel =
      typeof payload.customerLabel === "string"
        ? payload.customerLabel.slice(0, 120)
        : null;
  }

  if ("outcome" in payload) {
    const outcome = parseOutcome(payload.outcome);
    if (!outcome) {
      return NextResponse.json({ error: "Unknown outcome." }, { status: 400 });
    }
    patch.outcome = outcome;
  }

  if ("phone" in payload) {
    patch.phone = parsePhone(payload.phone);
  }

  if ("followUpAt" in payload) {
    patch.followUpAt = parseFollowUpAt(payload.followUpAt);
  }

  const { id } = await context.params;
  const result = await updateQuote(rep.id, id, patch);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 500 });
  }

  return NextResponse.json({ quote: result.data });
}

export async function DELETE(_request: Request, context: RouteContext) {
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

  const { id } = await context.params;
  const existing = await getQuote(rep.id, id);
  if (!existing.ok) {
    return NextResponse.json({ error: existing.error }, { status: 500 });
  }
  if (!existing.data) {
    return NextResponse.json({ error: "Quote not found." }, { status: 404 });
  }

  const result = await deleteQuote(rep.id, id);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
