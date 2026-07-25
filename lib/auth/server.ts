import { headers } from "next/headers";
import { displayName } from "./pins";

/**
 * The rep for the current request. Middleware has already verified the cookie
 * signature and stamped this header, so server components do not re-verify.
 */
export async function currentRep(): Promise<{ id: string; name: string } | null> {
  const id = (await headers()).get("x-vzb-rep");
  if (!id) return null;
  return { id, name: displayName(id) };
}
