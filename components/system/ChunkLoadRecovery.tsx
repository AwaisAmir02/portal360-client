"use client";

import { useEffect } from "react";

const RECOVERY_KEY = "portal360_chunk_recovery_once";

function shouldRecover(message: string, filename?: string | null) {
  const text = `${message} ${filename ?? ""}`.toLowerCase();
  return text.includes("chunkloaderror") || text.includes("/_next/static/chunks/");
}

export function ChunkLoadRecovery() {
  useEffect(() => {
    const recover = () => {
      if (sessionStorage.getItem(RECOVERY_KEY) === "1") return;
      sessionStorage.setItem(RECOVERY_KEY, "1");
      window.location.reload();
    };

    const reset = () => {
      sessionStorage.removeItem(RECOVERY_KEY);
    };

    const onError = (event: ErrorEvent) => {
      if (shouldRecover(event.message, event.filename)) {
        recover();
      }
    };

    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason;
      const message =
        typeof reason === "string"
          ? reason
          : typeof reason?.message === "string"
            ? reason.message
            : "";
      if (shouldRecover(message)) {
        recover();
      }
    };

    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onUnhandledRejection);
    window.addEventListener("pageshow", reset);

    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onUnhandledRejection);
      window.removeEventListener("pageshow", reset);
    };
  }, []);

  return null;
}
