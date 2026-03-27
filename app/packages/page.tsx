import { PortalHeader } from "@/components/portal-header";
import { PackagesPlansShowcase } from "@/components/packages-plans-showcase";

export default function PackagesPage() {
  return (
    <main className="relative min-h-screen bg-background">
      <PortalHeader />
      <div className="pt-24">
        <PackagesPlansShowcase />
      </div>
    </main>
  );
}

