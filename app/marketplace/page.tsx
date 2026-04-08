import { redirect } from "next/navigation";

export default function MarketplacePage() {
  redirect("/settings?tab=integrations");
}
