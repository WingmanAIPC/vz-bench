import AppShell from "@/components/AppShell";
import { allPromoViews } from "@/lib/promoView";
import { supabaseStatus, supabaseStatusMessage } from "@/lib/supabase/config";
import { pingSupabase } from "@/lib/supabase/server";
import SettingsForm from "./SettingsForm";

export default async function SettingsPage() {
  const asOf = new Date().toISOString().slice(0, 10);
  const needsReview = allPromoViews(asOf).filter(
    (p) => !p.verified || p.valuesPending,
  );

  // Checked on the server so the page states what is actually true of this
  // deployment rather than what the env vars imply.
  const status = supabaseStatus();
  const ping = status.kind === "ready" ? await pingSupabase() : null;

  const storage = {
    kind: status.kind,
    connected: ping?.ok ?? false,
    savedQuotes: ping?.ok ? ping.quotes : null,
    message: ping && !ping.ok ? ping.error : supabaseStatusMessage(status),
  };

  return (
    <AppShell title="Settings" back={{ href: "/", label: "Home" }}>
      <SettingsForm needsReview={needsReview} storage={storage} />
    </AppShell>
  );
}
