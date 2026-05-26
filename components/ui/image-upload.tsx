"use client";

import * as React from "react";
import { UploadCloud, X, Loader2, Image as ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./button";

interface ImageUploadProps {
  value?: string;
  onChange: (value: string) => void;
  className?: string;
  placeholder?: string;
  clientId?: string;
  ownerUserId?: string;
}

export function ImageUpload({ value, onChange, className, placeholder = "Upload an image", clientId, ownerUserId }: ImageUploadProps) {
  const [isUploading, setIsUploading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please select an image file.");
      return;
    }

    setIsUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append("file", file);
    if (clientId) formData.append("clientId", clientId);
    if (ownerUserId) formData.append("ownerUserId", ownerUserId);

    try {
      const res = await fetch("/api/storage/upload-image", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        throw new Error("Failed to upload image");
      }

      const json = await res.json();
      const url = json?.data?.url ?? json?.url;
      if (url) {
        onChange(url);
      }
    } catch (err: any) {
      setError(err.message || "An error occurred during upload.");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleRemove = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange("");
  };

  return (
    <div className={cn("space-y-2", className)}>
      <div
        className={cn(
          "relative flex flex-col items-center justify-center w-full min-h-[120px] rounded-xl border-2 border-dashed transition-colors overflow-hidden",
          value
            ? "border-transparent bg-muted/20"
            : "border-border/60 bg-muted/10 hover:border-indigo-500 hover:bg-indigo-500/5 cursor-pointer"
        )}
        onClick={() => !value && fileInputRef.current?.click()}
      >
        <input
          type="file"
          ref={fileInputRef}
          className="hidden"
          accept="image/*"
          onChange={handleFileChange}
        />

        {isUploading && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-background/80 backdrop-blur-sm">
            <Loader2 className="size-6 animate-spin text-indigo-500" />
            <span className="mt-2 text-xs font-medium text-muted-foreground">Uploading...</span>
          </div>
        )}

        {value ? (
          <div className="relative w-full h-full flex items-center justify-center p-2 group">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={value}
              alt="Uploaded"
              className="max-h-[120px] max-w-full rounded-lg object-contain"
            />
            <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100 rounded-lg">
              <Button
                type="button"
                variant="destructive"
                size="icon"
                className="h-8 w-8 rounded-full shadow-lg"
                onClick={handleRemove}
              >
                <X className="size-4" />
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-4 text-muted-foreground">
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-indigo-500/10 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-400">
              <UploadCloud className="size-5" />
            </div>
            <p className="text-xs font-medium text-foreground">{placeholder}</p>
            <p className="text-[10px] mt-1 opacity-70">PNG, JPG, SVG up to 5MB</p>
          </div>
        )}
      </div>
      {error && <p className="text-[10px] font-bold text-red-500">{error}</p>}
    </div>
  );
}
