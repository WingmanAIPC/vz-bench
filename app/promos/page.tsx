import AppShell from "@/components/AppShell";
import { allPromoViews } from "@/lib/promoView";
import PromoBrowser from "./PromoBrowser";

export default function PromosPage() {
  const asOf = new Date().toISOString().slice(0, 10);
  return (
    <AppShell title="Promos" back={{ href: "/", label: "Home" }}>
      <PromoBrowser promos={allPromoViews(asOf)} asOf={asOf} />
    </AppShell>
  );
}
