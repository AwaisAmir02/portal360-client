import { PortalShellLayout } from "@/components/portal/PortalShellLayout";
import { ClientPortalRouteGate } from "@/components/auth/ClientPortalRouteGate";

export default function PortalGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <PortalShellLayout>
      <ClientPortalRouteGate>{children}</ClientPortalRouteGate>
    </PortalShellLayout>
  );
}
