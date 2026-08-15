import AppShell from "@/components/AppShell";
import { currentRep } from "@/lib/auth/server";
import { listQuotes } from "@/lib/quotes/store";
import { supabaseStatus } from "@/lib/supabase/config";
import PixelLaunchHub from "./PixelLaunchHub";

export default async function LaunchPage() {
  const rep = await currentRep();
  const configured = supabaseStatus().kind === "ready";
  const result = configured && rep ? await listQuotes(rep.id) : null;
  const quotes = result?.ok ? result.data : [];
  const asOf = new Date().toISOString().slice(0, 10);

  return (
    <AppShell title="Pixel 11 Launch" back={{ href: "/", label: "Home" }}>
      <PixelLaunchHub quotes={quotes} repId={rep?.id ?? ""} asOf={asOf} />
    </AppShell>
  );
}
