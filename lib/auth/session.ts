import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "vzb_session";
const THIRTY_DAYS_SECONDS = 60 * 60 * 24 * 30;

export interface Session {
  rep: string;
}

/**
 * jose rather than node:crypto because middleware runs on the Edge runtime,
 * where the Node crypto module is unavailable.
 */
function secret(): Uint8Array {
  const value = process.env.SESSION_SECRET;
  if (!value) {
    throw new Error(
      "SESSION_SECRET is not set. Generate one with: openssl rand -hex 32",
    );
  }
  return new TextEncoder().encode(value);
}

export async function signSession(rep: string): Promise<string> {
  return new SignJWT({ rep })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${THIRTY_DAYS_SECONDS}s`)
    .sign(secret());
}

export async function verifySession(token: string): Promise<Session | null> {
  try {
    const { payload } = await jwtVerify(token, secret());
    return typeof payload.rep === "string" ? { rep: payload.rep } : null;
  } catch {
    return null;
  }
}

export const sessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: THIRTY_DAYS_SECONDS,
};
