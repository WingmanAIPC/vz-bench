import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/auth/session";

const PUBLIC_PATHS = ["/login", "/api/auth"];

/** The header downstream code trusts for rep identity. */
const REP_HEADER = "x-vzb-rep";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (PUBLIC_PATHS.some((path) => pathname.startsWith(path))) {
    // Strip any client-supplied rep header on the way in. These routes skip
    // verification, so leaving it intact would let a caller assert an identity
    // to anything downstream that reads it.
    const headers = new Headers(request.headers);
    headers.delete(REP_HEADER);
    return NextResponse.next({ request: { headers } });
  }

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = token ? await verifySession(token) : null;

  if (!session) {
    const login = new URL("/login", request.url);
    login.search = request.nextUrl.search;

    // Link previews fetch the shared URL without a cookie. A 302 to /login
    // often leaves Apple and iMessage with no HTML to read, so they never see
    // og:image. Rewriting keeps the URL the user shared while serving login.
    if (pathname === "/") {
      const headers = new Headers(request.headers);
      headers.delete(REP_HEADER);
      return NextResponse.rewrite(login, { request: { headers } });
    }

    if (pathname !== "/") login.searchParams.set("next", pathname);
    const response = NextResponse.redirect(login);
    if (token) response.cookies.delete(SESSION_COOKIE);
    return response;
  }

  // Downstream server components read the rep from here rather than
  // re-verifying the cookie on every request. `set` overwrites whatever the
  // client sent, so this cannot be spoofed.
  const headers = new Headers(request.headers);
  headers.set(REP_HEADER, session.rep);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: [
    /*
     * Everything except Next internals and static assets. Keeping the negative
     * lookahead here rather than listing routes means a new page is protected
     * by default — the safe direction to fail.
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
