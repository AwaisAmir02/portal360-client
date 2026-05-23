"use client";

import * as React from "react";
import { DialogTitle, DialogDescription, DialogClose } from "@/components/ui/dialog";
import { MarketplaceProviderLogo } from "@/components/marketplace/MarketplaceProviderLogo";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";

interface MarketplaceModalHeaderProps {
  providerId: string;
  title: string;
  description: string;
  onClose: () => void;
  actionButton?: React.ReactNode;
}

export function MarketplaceModalHeader({
  providerId,
  title,
  description,
  onClose,
  actionButton,
}: MarketplaceModalHeaderProps) {
  return (
    <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-border/60">
      {/* Left side: Logo + Title + Description */}
      <div className="flex items-start gap-3.5 min-w-0 flex-1">
        <MarketplaceProviderLogo id={providerId} size={38} className="mt-0.5" />
        <div className="min-w-0">
          <DialogTitle className="text-[15px] font-semibold text-foreground leading-tight">
            {title}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground mt-1 leading-normal">
            {description}
          </DialogDescription>
        </div>
      </div>

      {/* Right side: Action Button + Close Button */}
      <div className="flex items-center gap-2.5 shrink-0 self-start">
        {actionButton}
        <DialogClose
          render={
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              className="size-8 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label="Close dialog"
            />
          }
        >
          <X className="size-4" />
        </DialogClose>
      </div>
    </div>
  );
}
