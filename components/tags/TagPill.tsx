import React from "react";
import { cn } from "@/lib/utils";
import { X } from "lucide-react";

interface TagPillProps {
  name: string;
  color?: string;
  className?: string;
  onRemove?: () => void;
}

export function TagPill({ name, color, className, onRemove }: TagPillProps) {
  const c = color || "#8b5cf6";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold border transition-all duration-200",
        className
      )}
      style={{
        backgroundColor: `${c}14`, // 8% opacity in hex
        color: c,
        borderColor: `${c}33`, // 20% opacity in hex
      }}
    >
      <span>{name}</span>
      {onRemove && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          className="hover:bg-black/10 dark:hover:bg-white/10 rounded-full p-0.5 transition-colors"
        >
          <X className="h-3 w-3" style={{ color: c }} />
        </button>
      )}
    </span>
  );
}
