import Link from "next/link";
import AppShell from "@/components/AppShell";
import { currentRep } from "@/lib/auth/server";
import { listQuotes } from "@/lib/quotes/store";
import { supabaseStatus } from "@/lib/supabase/config";
import MonthView from "./MonthView";

export default async function MonthPage() {
  const rep = await currentRep();
  const configured = supabaseStatus().kind === "ready";
  const result = configured && rep ? await listQuotes(rep.id) : null;
  const quotes = result?.ok ? result.data : [];

  return (
    <AppShell title="My month" back={{ href: "/", label: "Home" }}>
      <MonthView quotes={quotes} configured={configured} />
    </AppShell>
  );
}
