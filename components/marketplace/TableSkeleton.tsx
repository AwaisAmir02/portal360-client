"use client";

import * as React from "react";

export function TableSkeleton({
  columns,
  rows = 5,
}: {
  columns: number;
  rows?: number;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-border/60 bg-card/30">
      <div className="max-h-[62vh] overflow-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border/60 bg-muted/60 backdrop-blur text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <tr>
              {Array.from({ length: columns }).map((_, idx) => (
                <th key={idx} className="px-4 py-3">
                  <div className="h-4 w-16 animate-pulse rounded bg-muted-foreground/20" />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: rows }).map((_, rIdx) => (
              <tr
                key={rIdx}
                className="border-b border-border/40 last:border-0 hover:bg-muted/10"
              >
                {Array.from({ length: columns }).map((_, cIdx) => (
                  <td key={cIdx} className="px-4 py-4">
                    <div
                      className="h-4 animate-pulse rounded bg-muted-foreground/15"
                      style={{
                        width: `${Math.floor(Math.random() * 40) + 40}%`,
                      }}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
