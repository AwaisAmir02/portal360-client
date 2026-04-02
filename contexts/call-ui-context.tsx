"use client";

import * as React from "react";

export type CallKind = "audio" | "video";

export type CallUiApi = {
  startCall: (kind: CallKind) => void;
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
