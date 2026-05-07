"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { useVerifimePricingQuery, type VerifimePricingItem } from "@/hooks/use-verifime";

const STATIC_PRICING: Array<{ key: string; label: string; price: number | null; isPOA: boolean; category: string }> = [
  { key: "individual_domestic_1", label: "Individual (Domestic) - 1 Photo ID", price: 4.5, isPOA: false, category: "INDIVIDUAL" },
  { key: "individual_domestic_2", label: "Individual (Domestic) - 2 Photo ID", price: 6.0, isPOA: false, category: "INDIVIDUAL" },
  { key: "individual_international", label: "Individual (International)", price: null, isPOA: true, category: "INDIVIDUAL" },
  { key: "sole_trader", label: "Sole Trader", price: 9.0, isPOA: false, category: "ORGANISATION" },
  { key: "partnership", label: "Partnership", price: 12.0, isPOA: false, category: "ORGANISATION" },
  { key: "private_company", label: "Private Company", price: 14.0, isPOA: false, category: "ORGANISATION" },
  { key: "public_company", label: "Public Company", price: 16.0, isPOA: false, category: "ORGANISATION" },
  { key: "complex_company", label: "Complex Company", price: 20.0, isPOA: false, category: "ORGANISATION" },
  { key: "smsf", label: "SMSF", price: 14.0, isPOA: false, category: "ORGANISATION" },
  { key: "trust", label: "Trust", price: 14.0, isPOA: false, category: "ORGANISATION" },
  { key: "pep_sanctions", label: "Ongoing PEP & Sanctions Screening", price: 3.0, isPOA: false, category: "ADDITIONAL" },
  { key: "adverse_media", label: "Adverse Media Checks", price: 3.0, isPOA: false, category: "ADDITIONAL" },
  { key: "austrac_ifti", label: "AUSTRAC IFTI Reporting", price: null, isPOA: true, category: "ADDITIONAL" },
  { key: "transaction_monitoring", label: "Transaction Monitoring", price: null, isPOA: true, category: "ADDITIONAL" },
  { key: "compliance_report", label: "Annual Compliance Report Builder", price: null, isPOA: true, category: "ADDITIONAL" },
];

const CATEGORY_LABELS: Record<string, string> = {
  INDIVIDUAL: "Individual",
  ORGANISATION: "Organisation",
  ADDITIONAL: "Additional",
};

function PriceCell({ item }: { item: { price: number | null; isPOA: boolean } }) {
  if (item.isPOA) {
    return (
      <span className="inline-block rounded-full border border-amber-400/40 bg-amber-500/8 px-2.5 py-0.5 text-[10px] font-bold uppercase text-amber-700 dark:text-amber-400">
        POA
      </span>
    );
  }
  return <span className="font-semibold text-foreground">AUD ${item.price!.toFixed(2)}</span>;
}

export default function VerifimePricingPage() {
  const pricingQuery = useVerifimePricingQuery();

  const rows = React.useMemo(() => {
    if (!pricingQuery.data) return STATIC_PRICING;
    return Object.entries(pricingQuery.data).map(([key, item]: [string, VerifimePricingItem]) => ({
      key,
      label: item.label,
      price: item.price,
      isPOA: item.isPOA,
      category: item.category,
    }));
  }, [pricingQuery.data]);

  const grouped = React.useMemo(() => {
    const g: Record<string, typeof rows> = {};
    for (const row of rows) {
      if (!g[row.category]) g[row.category] = [];
      g[row.category].push(row);
    }
    return g;
  }, [rows]);

  return (
    <div className="space-y-6 max-w-3xl">
      {["INDIVIDUAL", "ORGANISATION", "ADDITIONAL"].map((cat) => {
        const items = grouped[cat] ?? [];
        if (!items.length) return null;
        return (
          <div key={cat} className="rounded-2xl border border-border/60 bg-card overflow-hidden shadow-sm">
            <div className="border-b border-border/60 bg-muted/30 px-4 py-3">
              <p className="text-sm font-semibold text-foreground">{CATEGORY_LABELS[cat] ?? cat}</p>
            </div>
            <table className="w-full">
              <tbody>
                {items.map((item, i) => (
                  <tr key={item.key} className={cn("border-b border-border/40 last:border-0", i % 2 === 0 ? "" : "bg-muted/10")}>
                    <td className="px-4 py-3 text-sm text-foreground">{item.label}</td>
                    <td className="px-4 py-3 text-sm text-right whitespace-nowrap">
                      <PriceCell item={item} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}

      <p className="text-xs text-muted-foreground rounded-xl border border-border/40 bg-muted/10 px-4 py-3">
        All prices in AUD. POA items — contact VerifiMe for pricing.
      </p>
    </div>
  );
}
