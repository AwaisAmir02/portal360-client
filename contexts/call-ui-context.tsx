"use client";

import * as React from "react";

export type CallKind = "audio" | "video";

/** Teammate selected for a 1:1 workspace call (WhatsApp-style). */
export type CallPeer = {
  userId: string;
  displayName: string;
};

export type CallUiApi = {
  startCall: (
    kind: CallKind,
    peer: CallPeer,
    options?: { entityId?: string | null },
  ) => void;
};

const CallUiContext = React.createContext<CallUiApi | null>(null);

export function CallUiProvider({
  value,
  children,
}: {
  value: CallUiApi;
  children: React.ReactNode;
}) {
  return <CallUiContext.Provider value={value}>{children}</CallUiContext.Provider>;
}

export function useCallUi(): CallUiApi | null {
  return React.useContext(CallUiContext);
}
