import AppShell from "@/components/AppShell";
import SmartPromoQuote from "./SmartPromoQuote";

export default function SmartPromoPage() {
  const asOf = new Date().toISOString().slice(0, 10);
  return (
    <AppShell title="Smart Promo Quote" back={{ href: "/", label: "Home" }}>
      <SmartPromoQuote asOf={asOf} />
    </AppShell>
  );
}
