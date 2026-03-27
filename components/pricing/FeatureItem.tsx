import type { LucideIcon } from "lucide-react";
import { Check } from "lucide-react";

export function FeatureItem({
  children,
  icon: Icon,
}: {
  children: string;
  icon?: LucideIcon;
}) {
  return (
    <li className="flex items-start gap-2 text-sm text-muted-foreground">
      {Icon ? <Icon className="mt-0.5 size-4 text-primary" /> : <Check className="mt-0.5 size-4 text-primary" />}
      <span>{children}</span>
    </li>
  );
}

