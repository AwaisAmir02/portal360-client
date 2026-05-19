import { CrmLegacyQueryRedirect } from "@/components/crm/CrmLegacyQueryRedirect";

export default function CrmSectionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <CrmLegacyQueryRedirect />
      {children}
    </>
  );
}
