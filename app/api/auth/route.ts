import { NextResponse } from "next/server";
import { checkRateLimit, clearRateLimit } from "@/lib/auth/rateLimit";
import { displayName, repForPin } from "@/lib/auth/pins";
import { SESSION_COOKIE, sessionCookieOptions, signSession } from "@/lib/auth/session";

// node, not edge: the PIN comparison uses node:crypto's timingSafeEqual.
export const runtime = "nodejs";

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() ?? "unknown";
}

export async function POST(request: Request) {
  const ip = clientIp(request);

  const limit = checkRateLimit(ip);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Too many attempts. Try again in ${limit.retryAfterSeconds}s.` },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  let pin: unknown;
  try {
    ({ pin } = await request.json());
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  if (typeof pin !== "string" || !/^\d{4,8}$/.test(pin)) {
    return NextResponse.json({ error: "Incorrect PIN" }, { status: 401 });
  }

  const rep = repForPin(pin);
  if (!rep) {
    // Deliberately identical to the malformed-PIN response: telling an attacker
    // that a PIN was well-formed but wrong is free information.
    return NextResponse.json({ error: "Incorrect PIN" }, { status: 401 });
  }

  clearRateLimit(ip);

  const response = NextResponse.json({ rep, name: displayName(rep) });
  response.cookies.set(SESSION_COOKIE, await signSession(rep), sessionCookieOptions);
  return response;
}
