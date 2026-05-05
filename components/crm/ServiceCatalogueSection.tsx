"use client";

import { useState } from "react";
import { 
  useServiceCatalogueItems, 
  useServicePackages, 
  useServiceEngagements,
  useServiceMutations 
} from "@/hooks/crm/use-service-catalogue";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";
import { 
  Package, 
  Plus, 
  Search, 
  LayoutGrid, 
  Layers, 
  FileCheck,
  ShieldAlert,
  DollarSign
} from "lucide-react";
import { cn } from "@/lib/utils";

export function ServiceCatalogueSection() {
  const [activeTab, setActiveTab] = useState("catalogue");
  const [openAdd, setOpenAdd] = useState(false);
  const [q, setQ] = useState("");

  const { data: items = [] } = useServiceCatalogueItems() as { data: any[] };
  const { data: packages = [] } = useServicePackages() as { data: any[] };
  const { data: engagements = [] } = useServiceEngagements() as { data: any[] };
  const mutations = useServiceMutations();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Service Architecture</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">Manage firm services, packages, and client engagements</p>
        </div>
        <Button onClick={() => setOpenAdd(true)} className="bg-indigo-600 hover:bg-indigo-700">
          <Plus className="mr-2 size-4" /> Create {activeTab === "catalogue" ? "Service" : activeTab === "packages" ? "Package" : "Engagement"}
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="bg-slate-100/50 p-1 dark:bg-slate-800/50">
          <TabsTrigger value="catalogue" className="gap-2"><LayoutGrid className="size-4" /> Catalogue</TabsTrigger>
          <TabsTrigger value="packages" className="gap-2"><Layers className="size-4" /> Packages</TabsTrigger>
          <TabsTrigger value="engagements" className="gap-2"><FileCheck className="size-4" /> Engagements</TabsTrigger>
        </TabsList>

        <TabsContent value="catalogue" className="mt-6 space-y-4">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {items.map((item: any) => (
              <div key={item.id} className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 transition-all hover:shadow-md dark:border-white/10 dark:bg-slate-900">
                <div className="flex items-start justify-between">
                  <div className="rounded-xl bg-indigo-50 p-2.5 dark:bg-indigo-500/10">
                    <Package className="size-5 text-indigo-600 dark:text-indigo-400" />
                  </div>
                  {item.amlDesignatedService && (
                    <span className="flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:bg-amber-500/10 dark:text-amber-400">
                      <ShieldAlert className="size-3" /> AML
                    </span>
                  )}
                </div>
                <div className="mt-4">
                  <h3 className="font-semibold text-slate-900 dark:text-white">{item.name}</h3>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{item.description || "No description provided."}</p>
                </div>
                <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-white/5">
                  <span className="text-sm font-bold text-indigo-600 dark:text-indigo-400">${item.defaultFee?.toLocaleString()}</span>
                  <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">{item.category || "Uncategorized"}</span>
                </div>
              </div>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="packages" className="mt-6">
          <div className="grid gap-4 md:grid-cols-2">
            {packages.map((pkg: any) => (
              <div key={pkg.id} className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-slate-900">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">{pkg.name}</h3>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{pkg.description}</p>
                <div className="mt-4 space-y-2">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Included Services</p>
                  {pkg.lines?.map((line: any) => (
                    <div key={line.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800/50">
                      <span className="text-sm text-slate-700 dark:text-slate-300">{line.catalogueItem?.name}</span>
                      {line.isOptional && <span className="text-[10px] text-slate-400 italic">Optional</span>}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="engagements" className="mt-6">
          <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-white/10">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-900/50">
                <tr className="text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-6 py-4">Client / Lead</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4">Agreed Fee</th>
                  <th className="px-6 py-4">Engagement Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {engagements.map((eng: any) => (
                  <tr key={eng.id} className="bg-white hover:bg-slate-50/50 dark:bg-slate-900 dark:hover:bg-slate-800/50">
                    <td className="px-6 py-4">
                      <p className="font-medium text-slate-900 dark:text-white">{eng.entity?.entityName || eng.crmLead?.title || "Unknown"}</p>
                      <p className="text-[10px] text-slate-400 uppercase">{eng.entityId ? "Entity" : "Lead"}</p>
                    </td>
                    <td className="px-6 py-4">
                      <span className={cn(
                        "inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                        eng.status === "ACTIVE" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                      )}>
                        {eng.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 font-semibold text-indigo-600 dark:text-indigo-400">
                      ${eng.totalAgreedFee?.toLocaleString()}
                    </td>
                    <td className="px-6 py-4 text-slate-500">
                      {eng.engagementDate ? new Date(eng.engagementDate).toLocaleDateString() : "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TabsContent>
      </Tabs>

      <CrmModalShell
        open={openAdd}
        onClose={() => setOpenAdd(false)}
        title={`New ${activeTab === "catalogue" ? "Service" : activeTab === "packages" ? "Package" : "Engagement"}`}
        maxWidth="max-w-md"
      >
        <div className="space-y-4 py-4">
           {/* Basic fields for brevity - would expand in production */}
           <div className="space-y-1">
             <Label>Name</Label>
             <Input placeholder="Service or Package Name" />
           </div>
           <div className="space-y-1">
             <Label>Description</Label>
             <Input placeholder="Details..." />
           </div>
           <div className="space-y-1">
             <Label>Base Fee / Price</Label>
             <div className="relative">
               <DollarSign className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
               <Input className="pl-9" type="number" />
             </div>
           </div>
           <Button className="w-full bg-indigo-600 hover:bg-indigo-700" onClick={() => setOpenAdd(false)}>
             Save {activeTab}
           </Button>
        </div>
      </CrmModalShell>
    </div>
  );
}
