"use client";
import { use } from "react";
import { ESignSignView } from "@/components/esign/ESignSignView";

export default function ESignSignPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);

  console.log("=== ESIGN PAGE ===");
  console.log("Received token:", token);
  console.log("URL:", typeof window !== "undefined" ? window.location.href : "server");

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-bold text-red-600">Invalid Signing Link</h2>
          <p className="text-sm text-muted-foreground mt-2">Token missing in URL</p>
        </div>
      </div>
    );
  }

  return <ESignSignView token={token} />;
}