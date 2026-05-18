import { PortalShellLayout } from "@/components/portal/PortalShellLayout";

export default function PortalGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <PortalShellLayout>{children}</PortalShellLayout>;
}
