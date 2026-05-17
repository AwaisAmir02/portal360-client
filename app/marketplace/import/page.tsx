import { ImportHub } from "@/components/import/ImportHub";

export const metadata = { title: "Data Import · Marketplace" };

export default function MarketplaceImportPage() {
  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8">
      <ImportHub variant="marketplace" />
    </div>
  );
}
