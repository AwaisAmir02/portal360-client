"use client";

import React, { useState, useMemo } from "react";
import {
  Search,
  ArrowUpDown,
  ChevronUp,
  ChevronDown,
  Eye,
  Network,
  Pencil,
  MoreHorizontal,
  FileCheck2,
  Building2,
  Building,
  Plus,
  Trash,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface EntityRow {
  id: string;
  entityName: string;
  entityType?: string;
  status?: string;
  acn?: string;
  abn?: string;
  country?: string;
  contacts?: Array<any>;
  ownerships?: Array<any>;
  createdAt?: string | Date;
  [key: string]: any;
}

interface EntitiesDirectoryTableProps {
  entities: EntityRow[];
  allLodgements: any[];
  isLodgementOverdue: (dueDate: string | null, lodgedAt: string | null) => boolean;
  onViewDetails: (id: string) => void;
  onOpenHierarchy: (id: string) => void;
  onEditDetails: (id: string) => void;
  onAddEntityClick: () => void;
}

export function EntitiesDirectoryTable({
  entities,
  allLodgements,
  isLodgementOverdue,
  onViewDetails,
  onOpenHierarchy,
  onEditDetails,
  onAddEntityClick,
}: EntitiesDirectoryTableProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [sortColumn, setSortColumn] = useState<string>("entityName");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  // Sorting Handler
  const handleSort = (column: string) => {
    if (sortColumn === column) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortColumn(column);
      setSortDirection("asc");
    }
    setCurrentPage(1);
  };

  // Filter & Search Logic
  const filteredEntities = useMemo(() => {
    return entities.filter((e) => {
      const matchName = e.entityName.toLowerCase().includes(searchTerm.toLowerCase());
      const matchType = (e.entityType || "").toLowerCase().includes(searchTerm.toLowerCase());
      const matchReg = (e.acn || e.abn || "").toLowerCase().includes(searchTerm.toLowerCase());
      return matchName || matchType || matchReg;
    });
  }, [entities, searchTerm]);

  // Sort Logic
  const sortedEntities = useMemo(() => {
    const sorted = [...filteredEntities];
    if (!sortColumn) return sorted;

    sorted.sort((a, b) => {
      let valA = a[sortColumn];
      let valB = b[sortColumn];

      if (sortColumn === "contactsCount") {
        valA = a.contacts?.length || 0;
        valB = b.contacts?.length || 0;
      } else if (sortColumn === "ownersCount") {
        valA = (a.contacts || []).filter((c: any) => c.role?.toLowerCase() === "director").length + (a.ownerships || []).length;
        valB = (b.contacts || []).filter((c: any) => c.role?.toLowerCase() === "director").length + (b.ownerships || []).length;
      }

      if (valA == null) return sortDirection === "asc" ? 1 : -1;
      if (valB == null) return sortDirection === "asc" ? -1 : 1;

      const strA = String(valA).toLowerCase();
      const strB = String(valB).toLowerCase();

      if (strA < strB) return sortDirection === "asc" ? -1 : 1;
      if (strA > strB) return sortDirection === "asc" ? 1 : -1;
      return 0;
    });

    return sorted;
  }, [filteredEntities, sortColumn, sortDirection]);

  // Pagination Logic
  const totalPages = Math.ceil(sortedEntities.length / itemsPerPage);
  const paginatedEntities = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return sortedEntities.slice(start, start + itemsPerPage);
  }, [sortedEntities, currentPage]);

  const SortIcon = ({ column }: { column: string }) => {
    if (sortColumn !== column) return <ArrowUpDown className="ml-1.5 size-3.5 opacity-40 shrink-0" />;
    return sortDirection === "asc" ? (
      <ChevronUp className="ml-1.5 size-3.5 text-indigo-600 shrink-0" />
    ) : (
      <ChevronDown className="ml-1.5 size-3.5 text-indigo-600 shrink-0" />
    );
  };

  return (
    <div className="space-y-4">
      {/* Search & Filter Header Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            placeholder="Search entity by name, type, or ACN..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            className="pl-9 h-9 text-xs rounded-xl border-border bg-card"
          />
        </div>

        <Button
          size="sm"
          className="h-9 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white gap-1.5 shrink-0 self-stretch sm:self-auto"
          onClick={onAddEntityClick}
        >
          <Plus className="size-4" /> Add Legal Entity
        </Button>
      </div>

      {/* Main Table Card Layout */}
      <div className="rounded-2xl border border-border/50 bg-card overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b bg-muted/40 text-[10px] font-bold uppercase tracking-wider text-muted-foreground sticky top-0 z-10">
              <tr>
                <th
                  onClick={() => handleSort("entityName")}
                  className="px-5 py-3.5 cursor-pointer hover:bg-muted/60 transition-colors select-none"
                >
                  <div className="flex items-center">
                    Entity Name <SortIcon column="entityName" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort("entityType")}
                  className="px-5 py-3.5 cursor-pointer hover:bg-muted/60 transition-colors select-none"
                >
                  <div className="flex items-center">
                    Entity Type <SortIcon column="entityType" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort("status")}
                  className="px-5 py-3.5 cursor-pointer hover:bg-muted/60 transition-colors select-none"
                >
                  <div className="flex items-center">
                    Status <SortIcon column="status" />
                  </div>
                </th>
                <th className="px-5 py-3.5 select-none">Country</th>
                <th className="px-5 py-3.5 select-none">Registration Number</th>
                <th
                  onClick={() => handleSort("contactsCount")}
                  className="px-5 py-3.5 cursor-pointer hover:bg-muted/60 transition-colors select-none text-center"
                >
                  <div className="flex items-center justify-center">
                    Contacts <SortIcon column="contactsCount" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort("ownersCount")}
                  className="px-5 py-3.5 cursor-pointer hover:bg-muted/60 transition-colors select-none text-center"
                >
                  <div className="flex items-center justify-center">
                    Directors/Owners <SortIcon column="ownersCount" />
                  </div>
                </th>
                <th className="px-5 py-3.5 select-none">Compliance</th>
                <th className="px-5 py-3.5 select-none">Created Date</th>
                <th className="px-5 py-3.5 text-right select-none">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/30">
              {paginatedEntities.map((e) => {
                const entityLodgements = allLodgements.filter((l) => l.entityId === e.id);
                const overdueCount = entityLodgements.filter((l) => isLodgementOverdue(l.dueDate, l.lodgedAt)).length;
                const directorsCount = (e.contacts || []).filter((c: any) => c.role?.toLowerCase() === "director").length;
                const ownersCount = (e.ownerships || []).length;
                const registrationNumber = e.acn ? `ACN: ${e.acn}` : e.abn ? `ABN: ${e.abn}` : "—";
                
                return (
                  <tr
                    key={e.id}
                    className="hover:bg-muted/10 transition-colors group cursor-pointer"
                    onClick={() => onViewDetails(e.id)}
                  >
                    <td className="px-5 py-3 font-bold text-foreground max-w-[200px] truncate">
                      <span className="flex items-center gap-2">
                        <span className="text-base shrink-0">🏢</span>
                        <span className="truncate">{e.entityName}</span>
                      </span>
                    </td>
                    <td className="px-5 py-3 font-semibold text-muted-foreground uppercase tracking-wide text-[10px]">
                      {(e.entityType || "Company").replace(/_/g, " ")}
                    </td>
                    <td className="px-5 py-3">
                      <Badge
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[9px] font-extrabold uppercase border shadow-none",
                          e.status === "ACTIVE"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-300"
                            : "bg-zinc-100 text-zinc-600 border-zinc-200 dark:bg-zinc-800"
                        )}
                      >
                        {e.status || "ACTIVE"}
                      </Badge>
                    </td>
                    <td className="px-5 py-3 font-medium text-muted-foreground">
                      {e.country || "Australia"}
                    </td>
                    <td className="px-5 py-3 font-semibold text-foreground select-all font-mono text-[10.5px]">
                      {registrationNumber}
                    </td>
                    <td className="px-5 py-3 text-center font-bold text-foreground">
                      {e.contacts?.length || 0}
                    </td>
                    <td className="px-5 py-3 text-center font-bold text-foreground">
                      {directorsCount + ownersCount}
                    </td>
                    <td className="px-5 py-3">
                      {overdueCount > 0 ? (
                        <span className="inline-flex items-center gap-1 text-[9.5px] font-extrabold text-red-500 bg-red-50 dark:bg-red-950/20 px-2 py-0.5 rounded border border-red-200">
                          ⚠️ {overdueCount} Overdue
                        </span>
                      ) : entityLodgements.length > 0 ? (
                        <span className="inline-flex items-center gap-1 text-[9.5px] font-extrabold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/20 px-2 py-0.5 rounded border border-emerald-200">
                          ✓ Clear
                        </span>
                      ) : (
                        <span className="text-muted-foreground/60 text-[10px]">No Mandates</span>
                      )}
                    </td>
                    <td className="px-5 py-3 font-medium text-muted-foreground">
                      {e.createdAt
                        ? new Date(e.createdAt).toLocaleDateString("en-AU", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })
                        : "—"}
                    </td>
                    <td className="px-5 py-3 text-right" onClick={(ev) => ev.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1.5 opacity-80 group-hover:opacity-100 transition-opacity">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-7 rounded-lg hover:bg-indigo-50 hover:text-indigo-600 text-muted-foreground p-0"
                          onClick={() => onViewDetails(e.id)}
                          title="View Details"
                        >
                          <Eye className="size-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-7 rounded-lg hover:bg-indigo-50 hover:text-indigo-600 text-muted-foreground p-0"
                          onClick={() => onOpenHierarchy(e.id)}
                          title="Open Hierarchy"
                        >
                          <Network className="size-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-7 rounded-lg hover:bg-indigo-50 hover:text-indigo-600 text-muted-foreground p-0"
                          onClick={() => onEditDetails(e.id)}
                          title="Edit Details"
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {/* Empty State */}
              {sortedEntities.length === 0 && (
                <tr>
                  <td colSpan={10} className="text-center py-16 border-dashed">
                    <Building className="size-10 text-muted-foreground/30 mx-auto mb-2.5 animate-pulse" />
                    <h4 className="font-bold text-foreground text-sm">No Legal Entities Located</h4>
                    <p className="text-xs text-muted-foreground mt-1 max-w-xs mx-auto">
                      Search query returned empty, or no registration records have been mapped under this client core.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination footer */}
        {totalPages > 1 && (
          <div className="px-5 py-3 bg-muted/20 border-t border-border/40 flex items-center justify-between text-xs font-bold text-muted-foreground">
            <span>
              Showing Page {currentPage} of {totalPages} ({sortedEntities.length} entities listed)
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                className="h-8 rounded-lg text-[10px] font-bold"
                onClick={() => setCurrentPage((c) => Math.max(1, c - 1))}
                disabled={currentPage === 1}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-8 rounded-lg text-[10px] font-bold"
                onClick={() => setCurrentPage((c) => Math.min(totalPages, c + 1))}
                disabled={currentPage === totalPages}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
