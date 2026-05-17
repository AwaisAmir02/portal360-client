"use client";

import { useCallback } from "react";
import {
  useIntegrationsQuery,
  useXeroConnectionStatusQuery,
  getOAuthAuthorizeUrl,
  type IntegrationConnectionRow,
} from "@/hooks/use-integrations-catalog";
import { useVerifimeConnectionQuery } from "@/hooks/use-verifime";
import { useXpmStatusQuery } from "@/hooks/use-xpm";
import { type MarketplaceApp, MARKETPLACE_APPS } from "@/lib/marketplace-data";

export type AppConnectionStatus = {
  isConnected: boolean;
  label:
    | "Connected"
    | "Needs attention"
    | "Reconnect soon"
    | "Reconnect required"
    | "Connection degraded"
    | "Not connected"
    | "Needs PM scopes";
  tone: "ok" | "warning" | "critical" | "neutral";
  conn?: IntegrationConnectionRow;
  externalOrgName?: string;
  lastSyncAt?: string;
  lastSyncError?: string;
};

function healthFor(conn: IntegrationConnectionRow): AppConnectionStatus {
  const base = {
    conn,
    externalOrgName: conn.externalOrgName ?? undefined,
    lastSyncAt: conn.lastSyncAt ?? undefined,
    lastSyncError: conn.lastSyncError ?? undefined,
  };
  if (conn.lastSyncError) {
    return { ...base, isConnected: true, label: "Needs attention", tone: "warning" };
  }
  if (
    conn.tokenExpiresAt &&
    new Date(conn.tokenExpiresAt).getTime() < Date.now() + 15 * 60 * 1000
  ) {
    return { ...base, isConnected: true, label: "Reconnect soon", tone: "warning" };
  }
  return { ...base, isConnected: true, label: "Connected", tone: "ok" };
}

export function useMarketplaceConnections() {
  const { data: connections = [], isLoading, refetch } = useIntegrationsQuery();
  const hasXero = connections.some((c) => c.provider === "XERO");
  const { data: xeroStatus } = useXeroConnectionStatusQuery(hasXero);
  const { data: verifimeConn } = useVerifimeConnectionQuery();
  const { data: xpmStatus } = useXpmStatusQuery();

  const getAppStatus = useCallback(
    (app: MarketplaceApp): AppConnectionStatus => {
      // VerifiMe has its own connection API, not part of OAuth integrations
      if (app.id === "verifime") {
        if (verifimeConn?.isConnected) {
          return { isConnected: true, label: "Connected", tone: "ok" };
        }
        return { isConnected: false, label: "Not connected", tone: "neutral" };
      }

      // XPM has its own independent backend — use its own status endpoint
      if (app.id === "xpm") {
        if (!xpmStatus?.connected) {
          return { isConnected: false, label: "Not connected", tone: "neutral" };
        }
        // Mirror Xero's health-check order: reconnect > degraded > ok
        if (xpmStatus.reconnectRequired) {
          return { isConnected: true, label: "Reconnect required", tone: "critical" };
        }
        if (xpmStatus.connectionHealth === "degraded") {
          return { isConnected: true, label: "Connection degraded", tone: "warning" };
        }
        return { isConnected: true, label: "Connected", tone: "ok" };
      }

      // Demo / discovery-only apps have no real provider
      if (!app.provider) {
        return { isConnected: false, label: "Not connected", tone: "neutral" };
      }

      const conn = connections.find((c) => c.provider === app.provider);
      if (!conn) return { isConnected: false, label: "Not connected", tone: "neutral" };

      // For Xero, layer in richer status signals from the dedicated status endpoint
      if (app.provider === "XERO" && xeroStatus) {
        const base = {
          isConnected: true as const,
          conn,
          externalOrgName: conn.externalOrgName ?? xeroStatus.tenant?.name ?? undefined,
          lastSyncAt: conn.lastSyncAt ?? undefined,
          lastSyncError: conn.lastSyncError ?? undefined,
        };
        if (xeroStatus.reconnectRequired) {
          return { ...base, label: "Reconnect required", tone: "critical" };
        }
        if (xeroStatus.connectionHealth === "degraded") {
          return { ...base, label: "Connection degraded", tone: "warning" };
        }
        if (xeroStatus.connectionHealth === "warning") {
          return { ...base, label: "Needs attention", tone: "warning" };
        }
        return { ...base, label: "Connected", tone: "ok" };
      }

      return healthFor(conn);
    },
    [connections, xeroStatus, verifimeConn, xpmStatus],
  );

  const connectedApps = MARKETPLACE_APPS.filter((a) => getAppStatus(a).isConnected);
  const connectedIds = new Set(connectedApps.map((a) => a.id));

  const warningApps = MARKETPLACE_APPS.filter((a) => {
    const s = getAppStatus(a);
    return s.isConnected && s.tone === "warning";
  });

  const connect = async (app: MarketplaceApp) => {
    if (!app.oauthPath) return;
    const { url } = await getOAuthAuthorizeUrl(app.oauthPath);
    window.location.href = url;
  };

  return {
    isLoading,
    connections,
    xeroStatus,
    getAppStatus,
    connectedApps,
    connectedIds,
    warningApps,
    connect,
    refetch,
  };
}
