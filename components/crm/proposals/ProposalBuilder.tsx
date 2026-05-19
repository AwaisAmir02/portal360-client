"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  useProposalQuery,
  useSaveProposalBlocks,
  useUpdateProposal,
  useAiGenerateProposal,
  type Proposal,
  type ProposalBlock,
  type ProposalBlockType,
  type ProposalStatus,
} from "@/hooks/use-proposals";
import { apiErrorMessage } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  GripVertical,
  Loader2,
  PanelLeft,
  Plus,
  Save,
  Sparkles,
  Trash2,
  X,
  Check,
  AlignLeft,
  Heading,
  Image,
  Minus,
  Table2,
  LayoutGrid,
  FileText,
  ExternalLink,
} from "lucide-react";

// ── Types ──────────────────────────────────────────────────────────────────────

type BlockContent = Record<string, unknown>;

interface EditableBlock extends ProposalBlock {
  _localId: string;
}

const STATUS_OPTIONS: { value: ProposalStatus; label: string }[] = [
  { value: "DRAFT", label: "Draft" },
  { value: "SENT", label: "Sent" },
  { value: "ACCEPTED", label: "Accepted" },
  { value: "REJECTED", label: "Rejected" },
  { value: "EXPIRED", label: "Expired" },
];

const STATUS_COLORS: Record<ProposalStatus, string> = {
  DRAFT: "text-slate-600 bg-slate-100 dark:text-slate-300 dark:bg-slate-800",
  SENT: "text-blue-700 bg-blue-100 dark:text-blue-300 dark:bg-blue-900/40",
  ACCEPTED: "text-emerald-700 bg-emerald-100 dark:text-emerald-300 dark:bg-emerald-900/40",
  REJECTED: "text-red-600 bg-red-100 dark:text-red-400 dark:bg-red-900/40",
  EXPIRED: "text-amber-700 bg-amber-100 dark:text-amber-300 dark:bg-amber-900/40",
};

const BLOCK_TYPES: { type: ProposalBlockType; label: string; icon: React.ReactNode; description: string }[] = [
  { type: "COVER", label: "Cover", icon: <LayoutGrid className="size-3.5" />, description: "Title, subtitle, tagline" },
  { type: "HEADING", label: "Heading", icon: <Heading className="size-3.5" />, description: "Section header" },
  { type: "TEXT", label: "Text", icon: <AlignLeft className="size-3.5" />, description: "Rich paragraph" },
  { type: "IMAGE", label: "Image", icon: <Image className="size-3.5" />, description: "Image with caption" },
  { type: "LOGO", label: "Logo", icon: <FileText className="size-3.5" />, description: "Logo/brand block" },
  { type: "TABLE", label: "Table", icon: <Table2 className="size-3.5" />, description: "Data table" },
  { type: "DIVIDER", label: "Divider", icon: <Minus className="size-3.5" />, description: "Visual separator" },
  { type: "SPACER", label: "Spacer", icon: <Minus className="size-3.5 opacity-40" />, description: "Empty space" },
];

function defaultContent(type: ProposalBlockType): BlockContent {
  switch (type) {
    case "COVER": return { title: "Proposal Title", subtitle: "", tagline: "" };
    case "HEADING": return { text: "Section Heading", level: 2 };
    case "TEXT": return { html: "<p>Enter your content here.</p>" };
    case "IMAGE": return { url: "", alt: "", caption: "" };
    case "LOGO": return { url: "", alt: "Logo" };
    case "TABLE": return { headers: ["Item", "Description", "Price"], rows: [["", "", ""]] };
    case "DIVIDER": return {};
    case "SPACER": return { height: 32 };
    default: return {};
  }
}

let idCounter = 0;
function newLocalId() {
  return `local_${Date.now()}_${++idCounter}`;
}

// ── Block editor forms ────────────────────────────────────────────────────────

function BlockEditor({
  block,
  onChange,
  onAiAssist,
  aiLoading,
}: {
  block: EditableBlock;
  onChange: (content: BlockContent) => void;
  onAiAssist: (block: EditableBlock) => void;
  aiLoading: boolean;
}) {
  const c = block.content as Record<string, unknown>;

  if (block.type === "COVER") {
    return (
      <div className="space-y-2.5">
        <Field label="Title">
          <Input value={String(c.title ?? "")} onChange={(e) => onChange({ ...c, title: e.target.value })} />
        </Field>
        <Field label="Subtitle">
          <Input value={String(c.subtitle ?? "")} onChange={(e) => onChange({ ...c, subtitle: e.target.value })} />
        </Field>
        <Field label="Tagline">
          <Input value={String(c.tagline ?? "")} onChange={(e) => onChange({ ...c, tagline: e.target.value })} />
        </Field>
      </div>
    );
  }

  if (block.type === "HEADING") {
    return (
      <div className="space-y-2.5">
        <Field label="Text">
          <Input value={String(c.text ?? "")} onChange={(e) => onChange({ ...c, text: e.target.value })} />
        </Field>
        <Field label="Level">
          <select
            value={String(c.level ?? 2)}
            onChange={(e) => onChange({ ...c, level: Number(e.target.value) })}
            className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
          >
            <option value="1">H1 — Large</option>
            <option value="2">H2 — Medium</option>
            <option value="3">H3 — Small</option>
          </select>
        </Field>
        <AiButton block={block} onAiAssist={onAiAssist} aiLoading={aiLoading} />
      </div>
    );
  }

  if (block.type === "TEXT") {
    return (
      <div className="space-y-2.5">
        <Field label="Content (HTML)">
          <textarea
            value={String(c.html ?? "")}
            onChange={(e) => onChange({ ...c, html: e.target.value })}
            rows={5}
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
            placeholder="<p>Your content here. Basic HTML: &lt;p&gt;, &lt;strong&gt;, &lt;ul&gt;, &lt;li&gt;</p>"
          />
        </Field>
        <AiButton block={block} onAiAssist={onAiAssist} aiLoading={aiLoading} />
      </div>
    );
  }

  if (block.type === "IMAGE") {
    return (
      <div className="space-y-2.5">
        <Field label="Image URL">
          <Input value={String(c.url ?? "")} onChange={(e) => onChange({ ...c, url: e.target.value })} placeholder="https://…" />
        </Field>
        <Field label="Alt text">
          <Input value={String(c.alt ?? "")} onChange={(e) => onChange({ ...c, alt: e.target.value })} />
        </Field>
        <Field label="Caption">
          <Input value={String(c.caption ?? "")} onChange={(e) => onChange({ ...c, caption: e.target.value })} />
        </Field>
      </div>
    );
  }

  if (block.type === "LOGO") {
    return (
      <div className="space-y-2.5">
        <Field label="Logo URL">
          <Input value={String(c.url ?? "")} onChange={(e) => onChange({ ...c, url: e.target.value })} placeholder="https://…" />
        </Field>
        <Field label="Alt text">
          <Input value={String(c.alt ?? "")} onChange={(e) => onChange({ ...c, alt: e.target.value })} />
        </Field>
      </div>
    );
  }

  if (block.type === "TABLE") {
    const headers = (c.headers as string[]) ?? [];
    const rows = (c.rows as string[][]) ?? [];
    return (
      <div className="space-y-3">
        <div>
          <p className="mb-1.5 text-[11px] font-medium text-muted-foreground">Headers</p>
          <div className="flex flex-wrap gap-1.5">
            {headers.map((h, i) => (
              <Input
                key={i}
                value={h}
                onChange={(e) => {
                  const nh = [...headers]; nh[i] = e.target.value;
                  onChange({ ...c, headers: nh });
                }}
                className="h-7 w-28 text-xs"
              />
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() => onChange({ ...c, headers: [...headers, ""] })}
            >
              + Col
            </Button>
          </div>
        </div>
        <div>
          <p className="mb-1.5 text-[11px] font-medium text-muted-foreground">Rows</p>
          <div className="space-y-1.5">
            {rows.map((row, ri) => (
              <div key={ri} className="flex items-center gap-1">
                {headers.map((_, ci) => (
                  <Input
                    key={ci}
                    value={row[ci] ?? ""}
                    onChange={(e) => {
                      const nr = rows.map((r, rIdx) => rIdx === ri ? r.map((cell, cIdx) => cIdx === ci ? e.target.value : cell) : r);
                      onChange({ ...c, rows: nr });
                    }}
                    className="h-7 min-w-0 flex-1 text-xs"
                  />
                ))}
                <button
                  type="button"
                  onClick={() => onChange({ ...c, rows: rows.filter((_, i) => i !== ri) })}
                  className="shrink-0 text-muted-foreground hover:text-red-600"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            ))}
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-2 h-7 text-xs"
            onClick={() => onChange({ ...c, rows: [...rows, Array(headers.length).fill("")] })}
          >
            + Row
          </Button>
        </div>
      </div>
    );
  }

  if (block.type === "SPACER") {
    return (
      <Field label="Height (px)">
        <Input
          type="number"
          value={String(c.height ?? 32)}
          onChange={(e) => onChange({ ...c, height: Number(e.target.value) })}
          min={8}
          max={200}
          className="w-24"
        />
      </Field>
    );
  }

  return <p className="text-xs text-muted-foreground">No options for this block type.</p>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <p className="text-[11px] font-medium text-muted-foreground">{label}</p>
      {children}
    </div>
  );
}

function AiButton({ block, onAiAssist, aiLoading }: { block: EditableBlock; onAiAssist: (b: EditableBlock) => void; aiLoading: boolean }) {
  return (
    <button
      type="button"
      disabled={aiLoading}
      onClick={() => onAiAssist(block)}
      className="flex h-7 items-center gap-1.5 rounded-md bg-violet-500/10 px-2.5 text-xs font-medium text-violet-700 transition-colors hover:bg-violet-500/20 dark:text-violet-400 disabled:opacity-50"
    >
      {aiLoading ? <Loader2 className="size-3 animate-spin" /> : <Sparkles className="size-3" />}
      AI Improve
    </button>
  );
}

// ── Block preview ─────────────────────────────────────────────────────────────

function BlockPreview({ block }: { block: EditableBlock }) {
  const c = block.content as Record<string, unknown>;

  if (block.type === "COVER") {
    return (
      <div className="rounded-xl bg-gradient-to-br from-indigo-600 to-violet-700 p-8 text-center text-white">
        {!!c.title && <h1 className="text-2xl font-bold">{String(c.title)}</h1>}
        {!!c.subtitle && <p className="mt-2 text-lg text-white/80">{String(c.subtitle)}</p>}
        {!!c.tagline && <p className="mt-3 text-sm italic text-white/60">{String(c.tagline)}</p>}
      </div>
    );
  }
  if (block.type === "HEADING") {
    const level = Number(c.level ?? 2);
    const cls = level === 1 ? "text-2xl font-bold" : level === 2 ? "text-xl font-semibold" : "text-base font-semibold";
    return <p className={cn("text-foreground", cls)}>{String(c.text ?? "—")}</p>;
  }
  if (block.type === "TEXT") {
    return (
      <div
        className="prose prose-sm max-w-none dark:prose-invert"
        dangerouslySetInnerHTML={{ __html: String(c.html ?? "") }}
      />
    );
  }
  if (block.type === "IMAGE") {
    return c.url ? (
      <div className="space-y-1">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={String(c.url)} alt={String(c.alt ?? "")} className="max-h-48 rounded-lg object-contain" />
        {!!c.caption && <p className="text-center text-xs text-muted-foreground">{String(c.caption)}</p>}
      </div>
    ) : (
      <div className="flex h-24 items-center justify-center rounded-lg border border-dashed border-border text-xs text-muted-foreground">
        No image URL set
      </div>
    );
  }
  if (block.type === "LOGO") {
    return c.url ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={String(c.url)} alt={String(c.alt ?? "Logo")} className="h-12 object-contain" />
    ) : (
      <div className="flex h-12 items-center justify-center rounded-lg border border-dashed border-border text-xs text-muted-foreground">
        No logo URL set
      </div>
    );
  }
  if (block.type === "TABLE") {
    const headers = (c.headers as string[]) ?? [];
    const rows = (c.rows as string[][]) ?? [];
    return (
      <div className="overflow-x-auto rounded-lg border border-border/60">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-border/60 bg-muted/30">
              {headers.map((h, i) => <th key={i} className="px-3 py-2 text-left text-xs font-semibold text-foreground">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, ri) => (
              <tr key={ri} className="border-b border-border/40 last:border-0">
                {row.map((cell, ci) => <td key={ci} className="px-3 py-2 text-xs text-foreground">{cell}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  if (block.type === "DIVIDER") {
    return <hr className="border-border/60" />;
  }
  if (block.type === "SPACER") {
    return <div style={{ height: Number(c.height ?? 32) }} />;
  }
  return null;
}

// ── Main component ─────────────────────────────────────────────────────────────

interface Props {
  proposal: Proposal;
  onBack: () => void;
}

export function ProposalBuilder({ proposal: initialProposal, onBack }: Props) {
  const { data: freshProposal } = useProposalQuery(initialProposal.id);
  const proposal = freshProposal ?? initialProposal;

  const saveBlocks = useSaveProposalBlocks();
  const updateProposal = useUpdateProposal();
  const aiGenerate = useAiGenerateProposal();

  const [blocks, setBlocks] = useState<EditableBlock[]>(() =>
    (proposal.blocks ?? []).map((b) => ({ ...b, _localId: newLocalId() }))
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showAddBlock, setShowAddBlock] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [showAiPanel, setShowAiPanel] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiBlockPrompt, setAiBlockPrompt] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(proposal.title);
  const [currentStatus, setCurrentStatus] = useState<ProposalStatus>(proposal.status);
  const [sharecopied, setShareCopied] = useState(false);

  // Sync blocks from fresh data (on first load after creation)
  const syncedRef = useRef(false);
  useEffect(() => {
    if (!syncedRef.current && freshProposal?.blocks?.length) {
      setBlocks(freshProposal.blocks.map((b) => ({ ...b, _localId: newLocalId() })));
      syncedRef.current = true;
    }
  }, [freshProposal]);

  function showToast(type: "success" | "error", text: string) {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3500);
  }

  const selectedBlock = blocks.find((b) => b._localId === selectedId) ?? null;

  function updateBlock(localId: string, content: BlockContent) {
    setBlocks((prev) => prev.map((b) => b._localId === localId ? { ...b, content } : b));
  }

  function moveBlock(localId: string, dir: -1 | 1) {
    setBlocks((prev) => {
      const idx = prev.findIndex((b) => b._localId === localId);
      if (idx < 0) return prev;
      const next = idx + dir;
      if (next < 0 || next >= prev.length) return prev;
      const arr = [...prev];
      [arr[idx], arr[next]] = [arr[next], arr[idx]];
      return arr;
    });
  }

  function removeBlock(localId: string) {
    setBlocks((prev) => prev.filter((b) => b._localId !== localId));
    if (selectedId === localId) setSelectedId(null);
  }

  function addBlock(type: ProposalBlockType) {
    const newBlock: EditableBlock = {
      id: newLocalId(),
      _localId: newLocalId(),
      type,
      position: blocks.length,
      content: defaultContent(type),
    };
    setBlocks((prev) => [...prev, newBlock]);
    setSelectedId(newBlock._localId);
    setShowAddBlock(false);
  }

  async function handleSave() {
    setSaving(true);
    try {
      await saveBlocks.mutateAsync({
        id: proposal.id,
        blocks: blocks.map((b, i) => ({ id: b.id, type: b.type, position: i, content: b.content })),
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      showToast("error", apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleTitleSave() {
    setEditingTitle(false);
    if (titleDraft.trim() === proposal.title) return;
    try {
      await updateProposal.mutateAsync({ id: proposal.id, title: titleDraft.trim() });
    } catch (err) {
      showToast("error", apiErrorMessage(err));
    }
  }

  async function handleStatusChange(status: ProposalStatus) {
    setCurrentStatus(status);
    try {
      await updateProposal.mutateAsync({ id: proposal.id, status });
    } catch (err) {
      showToast("error", apiErrorMessage(err));
    }
  }

  async function handleAiGenerate() {
    if (!aiPrompt.trim()) return;
    try {
      const res = await aiGenerate.mutateAsync({
        prompt: aiPrompt,
        entityName: proposal.entity?.entityName,
      }) as { blocks: Array<{ type: string; content: BlockContent }> };
      const newBlocks: EditableBlock[] = res.blocks.map((b, i) => ({
        id: newLocalId(),
        _localId: newLocalId(),
        type: b.type as ProposalBlockType,
        position: i,
        content: b.content,
      }));
      setBlocks(newBlocks);
      setShowAiPanel(false);
      setAiPrompt("");
      showToast("success", `Generated ${newBlocks.length} blocks.`);
    } catch (err) {
      showToast("error", apiErrorMessage(err));
    }
  }

  async function handleAiBlockAssist(block: EditableBlock) {
    if (!aiBlockPrompt.trim()) {
      showToast("error", "Enter an instruction for AI assist.");
      return;
    }
    const textContent = block.type === "TEXT"
      ? String((block.content as Record<string, unknown>).html ?? "")
      : block.type === "HEADING"
      ? String((block.content as Record<string, unknown>).text ?? "")
      : JSON.stringify(block.content);
    try {
      const res = await aiGenerate.mutateAsync({
        prompt: aiBlockPrompt,
        blockType: block.type,
        existingContent: textContent,
      }) as { content: string };
      if (block.type === "TEXT") {
        updateBlock(block._localId, { ...block.content, html: `<p>${res.content}</p>` });
      } else if (block.type === "HEADING") {
        updateBlock(block._localId, { ...block.content, text: res.content });
      }
      setAiBlockPrompt("");
      showToast("success", "Block updated by AI.");
    } catch (err) {
      showToast("error", apiErrorMessage(err));
    }
  }

  function copyShareLink() {
    const url = `${window.location.origin}/proposal-share/${proposal.shareToken}`;
    navigator.clipboard.writeText(url).catch(() => {});
    setShareCopied(true);
    setTimeout(() => setShareCopied(false), 2000);
  }

  const statusCls = STATUS_COLORS[currentStatus];

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Top bar */}
      <div className="flex h-12 shrink-0 items-center gap-2 border-b border-border/60 bg-background px-3 dark:border-white/[0.08]">
        <button
          type="button"
          onClick={onBack}
          className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted/60 hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
        </button>

        <div className="flex min-w-0 flex-1 items-center gap-2">
          {editingTitle ? (
            <Input
              autoFocus
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={handleTitleSave}
              onKeyDown={(e) => { if (e.key === "Enter") handleTitleSave(); if (e.key === "Escape") { setEditingTitle(false); setTitleDraft(proposal.title); }}}
              className="h-7 max-w-xs text-sm font-medium"
            />
          ) : (
            <button
              type="button"
              onClick={() => { setEditingTitle(true); setTitleDraft(proposal.title); }}
              className="truncate text-sm font-medium text-foreground hover:text-indigo-600 dark:hover:text-indigo-400"
            >
              {proposal.title}
            </button>
          )}

          <select
            value={currentStatus}
            onChange={(e) => handleStatusChange(e.target.value as ProposalStatus)}
            className={cn("h-6 rounded-full border-0 px-2 text-[11px] font-semibold focus:ring-2 focus:ring-indigo-500/40", statusCls)}
          >
            {STATUS_OPTIONS.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {/* Share link */}
          <button
            type="button"
            onClick={copyShareLink}
            title="Copy public share link"
            className="flex h-7 items-center gap-1.5 rounded-md border border-border/60 px-2.5 text-xs text-muted-foreground hover:bg-muted/60 hover:text-foreground"
          >
            {sharecopied ? <Check className="size-3 text-emerald-600" /> : <Copy className="size-3" />}
            <span className="hidden sm:inline">{sharecopied ? "Copied!" : "Share"}</span>
          </button>

          {/* Preview */}
          <button
            type="button"
            onClick={() => setPreviewMode((p) => !p)}
            className={cn(
              "flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs",
              previewMode
                ? "bg-indigo-600 text-white hover:bg-indigo-700"
                : "border border-border/60 text-muted-foreground hover:bg-muted/60 hover:text-foreground",
            )}
          >
            <Eye className="size-3" />
            <span className="hidden sm:inline">Preview</span>
          </button>

          {/* AI generate */}
          <button
            type="button"
            onClick={() => setShowAiPanel((p) => !p)}
            className="flex h-7 items-center gap-1.5 rounded-md bg-violet-500/10 px-2.5 text-xs font-medium text-violet-700 hover:bg-violet-500/20 dark:text-violet-400"
          >
            <Sparkles className="size-3" />
            <span className="hidden sm:inline">AI Generate</span>
          </button>

          {/* Save */}
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className={cn(
              "flex h-7 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors",
              saved
                ? "bg-emerald-600 text-white"
                : "bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-60",
            )}
          >
            {saving ? <Loader2 className="size-3 animate-spin" /> : saved ? <Check className="size-3" /> : <Save className="size-3" />}
            <span className="hidden sm:inline">{saved ? "Saved!" : "Save"}</span>
          </button>
        </div>
      </div>

      {/* AI panel */}
      {showAiPanel && (
        <div className="shrink-0 border-b border-violet-500/20 bg-violet-500/[0.04] px-4 py-3">
          <div className="flex items-start gap-3">
            <Sparkles className="mt-0.5 size-4 shrink-0 text-violet-600 dark:text-violet-400" />
            <div className="flex-1 space-y-2">
              <p className="text-xs font-medium text-violet-900 dark:text-violet-300">
                AI Proposal Generator — replaces all blocks with AI-generated content
              </p>
              <div className="flex gap-2">
                <textarea
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="e.g. Write a professional accounting services proposal for a small business, including services overview, pricing, and next steps."
                  rows={2}
                  className="flex-1 resize-none rounded-lg border border-violet-500/30 bg-background px-3 py-2 text-sm text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-violet-500/40"
                />
                <Button
                  size="sm"
                  disabled={!aiPrompt.trim() || aiGenerate.isPending}
                  onClick={handleAiGenerate}
                  className="shrink-0 self-start bg-violet-600 hover:bg-violet-700"
                >
                  {aiGenerate.isPending ? <Loader2 className="size-4 animate-spin" /> : "Generate"}
                </Button>
              </div>
            </div>
            <button type="button" onClick={() => setShowAiPanel(false)} className="mt-0.5 text-muted-foreground hover:text-foreground">
              <X className="size-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main: block list + editor panel */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left: block list */}
        {!previewMode && (
          <div className="flex w-56 shrink-0 flex-col border-r border-border/60 bg-background dark:border-white/[0.08]">
            <div className="flex items-center justify-between border-b border-border/60 px-3 py-2 dark:border-white/[0.08]">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Blocks ({blocks.length})
              </p>
              <button
                type="button"
                onClick={() => setShowAddBlock((p) => !p)}
                className="flex size-6 items-center justify-center rounded-md bg-indigo-600 text-white hover:bg-indigo-700"
              >
                <Plus className="size-3.5" />
              </button>
            </div>

            {/* Add block panel */}
            {showAddBlock && (
              <div className="border-b border-border/60 p-2 dark:border-white/[0.08]">
                <div className="grid grid-cols-2 gap-1">
                  {BLOCK_TYPES.map((bt) => (
                    <button
                      key={bt.type}
                      type="button"
                      onClick={() => addBlock(bt.type)}
                      className="flex flex-col items-start gap-0.5 rounded-md border border-border/60 px-2 py-1.5 text-left hover:border-indigo-500/40 hover:bg-indigo-500/[0.05] dark:border-white/[0.08]"
                    >
                      <span className="flex items-center gap-1 text-[11px] font-medium text-foreground">
                        {bt.icon}
                        {bt.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-2">
              {blocks.length === 0 ? (
                <p className="pt-4 text-center text-[11px] text-muted-foreground">
                  No blocks yet. Click + to add.
                </p>
              ) : (
                <div className="space-y-1">
                  {blocks.map((block, idx) => (
                    <div
                      key={block._localId}
                      onClick={() => setSelectedId(block._localId)}
                      className={cn(
                        "group flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs transition-colors",
                        selectedId === block._localId
                          ? "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300"
                          : "text-foreground hover:bg-muted/50",
                      )}
                    >
                      <GripVertical className="size-3 shrink-0 text-muted-foreground/40" />
                      <span className="flex-1 truncate font-medium">
                        {block.type === "HEADING"
                          ? String((block.content as Record<string, unknown>).text ?? "Heading")
                          : block.type === "TEXT"
                          ? "Text block"
                          : block.type.charAt(0) + block.type.slice(1).toLowerCase()}
                      </span>
                      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); moveBlock(block._localId, -1); }}
                          disabled={idx === 0}
                          className="flex size-4 items-center justify-center rounded disabled:opacity-30"
                        >
                          <ChevronUp className="size-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); moveBlock(block._localId, 1); }}
                          disabled={idx === blocks.length - 1}
                          className="flex size-4 items-center justify-center rounded disabled:opacity-30"
                        >
                          <ChevronDown className="size-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); removeBlock(block._localId); }}
                          className="flex size-4 items-center justify-center rounded text-muted-foreground hover:text-red-600"
                        >
                          <X className="size-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Center: preview canvas */}
        <div className="flex min-w-0 flex-1 flex-col overflow-y-auto bg-muted/20 p-4 dark:bg-slate-950/50">
          {blocks.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
              <div className="flex size-14 items-center justify-center rounded-xl bg-muted/50">
                <FileText className="size-7 text-muted-foreground" />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">Start building your proposal</p>
                <p className="mt-1 text-xs text-muted-foreground">Add blocks from the left panel, or use AI to generate the whole proposal at once.</p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={() => setShowAddBlock(true)}>
                  <Plus className="size-3.5" /> Add Block
                </Button>
                <Button size="sm" className="gap-1.5 bg-violet-600 text-xs hover:bg-violet-700" onClick={() => setShowAiPanel(true)}>
                  <Sparkles className="size-3.5" /> AI Generate
                </Button>
              </div>
            </div>
          ) : (
            <div className="mx-auto w-full max-w-2xl space-y-4">
              {blocks.map((block) => (
                <div
                  key={block._localId}
                  onClick={() => !previewMode && setSelectedId(block._localId)}
                  className={cn(
                    "rounded-xl border bg-background/90 p-4 transition-all dark:bg-slate-900/60",
                    !previewMode && "cursor-pointer",
                    !previewMode && selectedId === block._localId
                      ? "border-indigo-500/60 ring-2 ring-indigo-500/20"
                      : "border-border/60 dark:border-white/[0.08]",
                    !previewMode && selectedId !== block._localId && "hover:border-indigo-500/30",
                  )}
                >
                  <BlockPreview block={block} />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: selected block editor */}
        {!previewMode && selectedBlock && (
          <div className="flex w-64 shrink-0 flex-col border-l border-border/60 bg-background dark:border-white/[0.08]">
            <div className="flex items-center justify-between border-b border-border/60 px-3 py-2.5 dark:border-white/[0.08]">
              <p className="text-xs font-semibold text-foreground">
                {selectedBlock.type.charAt(0) + selectedBlock.type.slice(1).toLowerCase()} Block
              </p>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3">
              <BlockEditor
                block={selectedBlock}
                onChange={(content) => updateBlock(selectedBlock._localId, content)}
                onAiAssist={(block) => {
                  if (!aiBlockPrompt.trim()) {
                    showToast("error", "Enter an instruction below first.");
                    return;
                  }
                  handleAiBlockAssist(block);
                }}
                aiLoading={aiGenerate.isPending}
              />

              {(selectedBlock.type === "TEXT" || selectedBlock.type === "HEADING") && (
                <div className="mt-4 space-y-2 border-t border-border/60 pt-3 dark:border-white/[0.08]">
                  <p className="text-[11px] font-medium text-violet-700 dark:text-violet-400">AI Assist for this block</p>
                  <textarea
                    value={aiBlockPrompt}
                    onChange={(e) => setAiBlockPrompt(e.target.value)}
                    rows={2}
                    placeholder="e.g. Make this more concise and professional"
                    className="w-full resize-none rounded-md border border-violet-500/30 bg-background px-2.5 py-1.5 text-xs text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-violet-500/40"
                  />
                  <button
                    type="button"
                    disabled={aiGenerate.isPending || !aiBlockPrompt.trim()}
                    onClick={() => handleAiBlockAssist(selectedBlock)}
                    className="flex h-7 w-full items-center justify-center gap-1.5 rounded-md bg-violet-500/10 text-xs font-medium text-violet-700 hover:bg-violet-500/20 dark:text-violet-400 disabled:opacity-50"
                  >
                    {aiGenerate.isPending ? <Loader2 className="size-3 animate-spin" /> : <Sparkles className="size-3" />}
                    Apply AI Improvement
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Toast */}
      {toast && (
        <div className={cn(
          "fixed bottom-5 right-5 z-50 rounded-xl px-4 py-3 text-sm font-medium shadow-xl",
          toast.type === "success" ? "bg-emerald-600 text-white" : "bg-red-600 text-white",
        )}>
          {toast.text}
        </div>
      )}
    </div>
  );
}
