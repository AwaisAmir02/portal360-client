import { AlertTriangle, X } from "lucide-react";

interface AlertBannerProps {
  appName: string;
  message: string;
  actionLabel: string;
  onAction?: () => void;
  onDismiss?: () => void;
}

export function AlertBanner({
  appName,
  message,
  actionLabel,
  onAction,
  onDismiss,
}: AlertBannerProps) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3">
      <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
      <div className="flex-1 min-w-0">
        <span className="text-sm font-semibold text-foreground">{appName}</span>
        <span className="text-sm text-muted-foreground ml-2">{message}</span>
      </div>
      <button
        onClick={onAction}
        className="shrink-0 px-3 py-1.5 text-xs font-semibold bg-amber-500 text-white rounded-lg hover:bg-amber-600 transition-colors"
      >
        {actionLabel}
      </button>
      {onDismiss && (
        <button
          onClick={onDismiss}
          className="shrink-0 rounded-md p-0.5 text-muted-foreground opacity-70 hover:opacity-100 transition-opacity"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
