import { type AppTag } from "@/lib/marketplace-data";

const TAG_STYLES: Record<AppTag, string> = {
  APP:    "bg-muted/60 text-muted-foreground border border-border/60",
  AGENT:  "bg-blue-500/10 text-blue-500 border border-blue-500/20",
  BREEZE: "bg-orange-500/10 text-orange-500 border border-orange-500/20",
  BETA:   "bg-muted/60 text-muted-foreground border border-border/60",
};

export function AppTagBadge({ tag }: { tag: AppTag }) {
  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide ${TAG_STYLES[tag]}`}
    >
      {tag}
    </span>
  );
}
