"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { apiGet } from "@/lib/api-client";
import type { Proposal, ProposalBlock } from "@/hooks/use-proposals";
import { cn } from "@/lib/utils";
import { Loader2, FileText } from "lucide-react";

type BlockContent = Record<string, unknown>;

function BlockView({ block }: { block: ProposalBlock }) {
  const c = block.content as BlockContent;

  if (block.type === "COVER") {
    return (
      <div className="rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-700 p-10 text-center text-white shadow-lg">
        {!!c.title && <h1 className="text-3xl font-bold tracking-tight">{String(c.title)}</h1>}
        {!!c.subtitle && <p className="mt-3 text-xl text-white/80">{String(c.subtitle)}</p>}
        {!!c.tagline && <p className="mt-4 text-sm italic text-white/60">{String(c.tagline)}</p>}
      </div>
    );
  }
  if (block.type === "HEADING") {
    const level = Number(c.level ?? 2);
    if (level === 1) return <h1 className="text-3xl font-bold tracking-tight text-foreground">{String(c.text ?? "")}</h1>;
    if (level === 2) return <h2 className="text-2xl font-semibold text-foreground">{String(c.text ?? "")}</h2>;
    return <h3 className="text-xl font-semibold text-foreground">{String(c.text ?? "")}</h3>;
  }
  if (block.type === "TEXT") {
    return (
      <div
        className="prose prose-neutral max-w-none text-foreground dark:prose-invert"
        dangerouslySetInnerHTML={{ __html: String(c.html ?? "") }}
      />
    );
  }
  if (block.type === "IMAGE") {
    return c.url ? (
      <figure className="space-y-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={String(c.url)}
          alt={String(c.alt ?? "")}
          className="max-h-96 w-full rounded-xl object-contain"
        />
        {!!c.caption && <figcaption className="text-center text-sm text-muted-foreground">{String(c.caption)}</figcaption>}
      </figure>
    ) : null;
  }
  if (block.type === "LOGO") {
    return c.url ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={String(c.url)} alt={String(c.alt ?? "Logo")} className="h-16 object-contain" />
    ) : null;
  }
  if (block.type === "TABLE") {
    const headers = (c.headers as string[]) ?? [];
    const rows = (c.rows as string[][]) ?? [];
    return (
      <div className="overflow-x-auto rounded-xl border border-border/60">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-border/60 bg-muted/40">
              {headers.map((h, i) => (
                <th key={i} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, ri) => (
              <tr key={ri} className="border-b border-border/40 last:border-0 hover:bg-muted/20">
                {row.map((cell, ci) => (
                  <td key={ci} className="px-4 py-3 text-foreground">{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  if (block.type === "DIVIDER") {
    return <hr className="border-border/40" />;
  }
  if (block.type === "SPACER") {
    return <div style={{ height: Number(c.height ?? 32) }} />;
  }
  return null;
}

export default function ProposalSharePage() {
  const params = useParams();
  const token = params?.token as string;

  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    apiGet<Proposal>(`/api/proposals/share/${token}`)
      .then(setProposal)
      .catch(() => setError("This proposal link is invalid or has expired."))
      .finally(() => setLoading(false));
  }, [token]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="size-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  if (error || !proposal) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-4 text-center">
        <div className="flex size-14 items-center justify-center rounded-xl bg-muted/50">
          <FileText className="size-7 text-muted-foreground" />
        </div>
        <h1 className="text-xl font-semibold text-foreground">Proposal not found</h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          {error ?? "This proposal link is invalid or has expired."}
        </p>
      </div>
    );
  }

  const sortedBlocks = [...(proposal.blocks ?? [])].sort((a, b) => a.position - b.position);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b border-border/60 bg-muted/20 px-4 py-3">
        <div className="mx-auto flex max-w-3xl items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex size-7 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <FileText className="size-3.5" />
            </div>
            <span className="text-sm font-medium text-muted-foreground">Proposal</span>
          </div>
          {proposal.entity && (
            <span className="rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground">
              {proposal.entity.entityName}
            </span>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="mx-auto max-w-3xl space-y-6 px-4 py-10">
        {sortedBlocks.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-20 text-center">
            <FileText className="size-10 text-muted-foreground/40" />
            <p className="text-muted-foreground">This proposal has no content yet.</p>
          </div>
        ) : (
          sortedBlocks.map((block) => (
            <div key={block.id}>
              <BlockView block={block} />
            </div>
          ))
        )}
      </div>

      {/* Footer */}
      <div className="border-t border-border/60 px-4 py-6 text-center">
        <p className="text-xs text-muted-foreground">
          This proposal was created and shared securely.
        </p>
      </div>
    </div>
  );
}
