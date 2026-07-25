import AppShell from "@/components/AppShell";
import { allPromoViews } from "@/lib/promoView";
import SettingsForm from "./SettingsForm";

export default function SettingsPage() {
  const asOf = new Date().toISOString().slice(0, 10);
  const needsReview = allPromoViews(asOf).filter(
    (p) => !p.verified || p.valuesPending,
  );

  return (
    <AppShell title="Settings" back={{ href: "/", label: "Home" }}>
      <SettingsForm needsReview={needsReview} />
    </AppShell>
  );
}
