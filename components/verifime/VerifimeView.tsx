"use client";
import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  ShieldCheck,
  RefreshCw,
  Settings2,
  Plus,
  Search,
  Loader2,
  AlertTriangle,
  ExternalLink,
  CheckCircle2,
  Clock,
  XCircle,
  RotateCcw,
  Link2Off,
} from "lucide-react";
import {
  useVerifimeConnectionQuery,
  useVerifimeOrdersQuery,
  type VerifimeOrder,
  type VerifimeOrderStatus,
} from "@/hooks/use-verifime";
import { ConnectVerifimeModal } from "./ConnectVerifimeModal";
import { NewOrderModal } from "./NewOrderModal";

// ─── Helpers ──────────────────────────────────────────────────────────────

function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatAud(amount: number): string {
  return `$${amount.toFixed(2)} AUD`;
}

const STATUS_CONFIG: Record<
  VerifimeOrderStatus,
  { label: string; className: string; Icon: React.ElementType }
> = {
  PENDING_INVITE: {
    label: "Pending Invite",
    className:
      "border-amber-400/50 bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-300",
    Icon: Clock,
  },
  INVITE_SENT: {
    label: "Invite Sent",
    className:
      "border-blue-400/50 bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-300",
    Icon: CheckCircle2,
  },
  PROCESSING: {
    label: "Processing",
    className:
      "border-indigo-400/50 bg-indigo-50 text-indigo-700 dark:bg-indigo-900/20 dark:text-indigo-300",
    Icon: RotateCcw,
  },
  COMPLETED: {
    label: "Completed",
    className:
      "border-emerald-400/50 bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300",
    Icon: CheckCircle2,
  },
  FAILED: {
    label: "Failed",
    className:
      "border-red-400/50 bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-300",
    Icon: XCircle,
  },
  EXPIRED: {
    label: "Expired",
    className:
      "border-slate-400/50 bg-slate-50 text-slate-600 dark:bg-slate-800/20 dark:text-slate-400",
    Icon: Clock,
  },
};

// ─── Stat card ────────────────────────────────────────────────────────────

function StatCard({
  label,
  value,
  color,
}: {
  label: string;
  value: string | number;
  color: string;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border bg-white dark:bg-slate-900 p-4 shadow-sm",
        "border-b-4",
        color
      )}
    >
      <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1">
        {label}
      </p>
      <p className="text-2xl font-black text-slate-900 dark:text-white">
        {value}
      </p>
    </div>
  );
}

// ─── Not-connected banner ─────────────────────────────────────────────────

function ConnectionBanner({
  onConnect,
}: {
  onConnect: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col sm:flex-row items-start sm:items-center gap-4 rounded-2xl border border-amber-300/60 bg-amber-50 dark:bg-amber-900/10 p-5"
    >
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <div className="p-2.5 rounded-xl bg-amber-100 dark:bg-amber-900/30 shrink-0">
          <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400" />
        </div>
        <div>
          <p className="font-bold text-amber-900 dark:text-amber-200">
            VerifiMe Not Connected
          </p>
          <p className="text-sm text-amber-700 dark:text-amber-400 mt-0.5">
            Connect your VerifiMe account to start sending KYC/AML verification
            invites.
          </p>
        </div>
      </div>
      <Button
        size="sm"
        className="gap-2 bg-amber-600 hover:bg-amber-700 text-white shrink-0"
        onClick={onConnect}
      >
        <Link2Off className="w-3.5 h-3.5" />
        Connect VerifiMe
      </Button>
    </motion.div>
  );
}

// ─── Orders table ─────────────────────────────────────────────────────────

function OrdersTable({
  orders,
  isLoading,
  onNewOrder,
  isConnected,
}: {
  orders: VerifimeOrder[];
  isLoading: boolean;
  onNewOrder: () => void;
  isConnected: boolean;
}) {
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16 gap-2 text-muted-foreground">
        <Loader2 className="w-5 h-5 animate-spin" />
        <span className="text-sm">Loading orders…</span>
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <ShieldCheck className="w-12 h-12 text-muted-foreground/30 mb-3" />
        <p className="text-sm font-medium text-muted-foreground">
          No verification orders found for this entity
        </p>
        {isConnected && (
          <Button
            size="sm"
            variant="outline"
            className="mt-4 gap-2"
            onClick={onNewOrder}
          >
            <Plus className="w-3.5 h-3.5" />
            Create First Order
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border/60">
      <div className="overflow-auto max-h-[52vh]">
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 z-10 border-b border-border/60 bg-muted/60 backdrop-blur">
            <tr>
              <th className="px-4 py-3 text-[10px] font-black uppercase tracking-wider text-muted-foreground whitespace-nowrap">
                Reference
              </th>
              <th className="px-4 py-3 text-[10px] font-black uppercase tracking-wider text-muted-foreground whitespace-nowrap">
                End Client
              </th>
              <th className="px-4 py-3 text-[10px] font-black uppercase tracking-wider text-muted-foreground whitespace-nowrap">
                Verifications
              </th>
              <th className="px-4 py-3 text-[10px] font-black uppercase tracking-wider text-muted-foreground whitespace-nowrap text-right">
                Amount
              </th>
              <th className="px-4 py-3 text-[10px] font-black uppercase tracking-wider text-muted-foreground whitespace-nowrap">
                Status
              </th>
              <th className="px-4 py-3 text-[10px] font-black uppercase tracking-wider text-muted-foreground whitespace-nowrap">
                Created
              </th>
              <th className="px-4 py-3 text-[10px] font-black uppercase tracking-wider text-muted-foreground whitespace-nowrap">
                Report
              </th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order, i) => {
              const statusCfg =
                STATUS_CONFIG[order.verifimeStatus] ??
                STATUS_CONFIG.PENDING_INVITE;
              const verificationLabels = (
                order.verificationItems as Array<{
                  label?: string;
                  type?: string;
                }>
              )
                .map((v) => v.label ?? v.type ?? "—")
                .join(", ");

              return (
                <motion.tr
                  key={order.id}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.03 }}
                  className="border-b border-border/40 last:border-0 hover:bg-muted/20 transition-colors"
                >
                  <td className="px-4 py-3">
                    <span className="font-mono text-xs text-muted-foreground">
                      {order.verifimeReferenceId ?? order.id.slice(-8)}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium truncate max-w-[160px]">
                      {order.endClientName ?? order.endClientEmail}
                    </p>
                    {order.endClientName && (
                      <p className="text-xs text-muted-foreground truncate max-w-[160px]">
                        {order.endClientEmail}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-xs text-muted-foreground max-w-[200px] truncate">
                      {verificationLabels || "—"}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums font-semibold whitespace-nowrap">
                    {formatAud(order.totalAmount)}
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      variant="outline"
                      className={cn(
                        "text-[10px] font-bold uppercase rounded-full px-2.5 gap-1 whitespace-nowrap",
                        statusCfg.className
                      )}
                    >
                      {order.verifimeStatus === "COMPLETED" && (
                        <CheckCircle2 className="w-2.5 h-2.5" />
                      )}
                      {statusCfg.label}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-sm text-muted-foreground">
                    {formatDate(order.createdAt)}
                  </td>
                  <td className="px-4 py-3">
                    {order.verificationReportUrl ? (
                      <a
                        href={order.verificationReportUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                      >
                        View <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </td>
                </motion.tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Main view ────────────────────────────────────────────────────────────

export function VerifimeView() {
  const [entitySearch, setEntitySearch] = React.useState("");
  const [activeEntityId, setActiveEntityId] = React.useState<string | null>(
    null
  );
  const [showConnectModal, setShowConnectModal] = React.useState(false);
  const [showNewOrderModal, setShowNewOrderModal] = React.useState(false);
  const [toast, setToast] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const connectionQuery = useVerifimeConnectionQuery();
  const ordersQuery = useVerifimeOrdersQuery(activeEntityId);

  const isConnected = connectionQuery.data?.isConnected ?? false;
  const connectionData = connectionQuery.data?.connection ?? null;

  // Auto-dismiss toast
  React.useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(id);
  }, [toast]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const val = entitySearch.trim();
    if (val) setActiveEntityId(val);
  };

  const handleRefresh = () => {
    void connectionQuery.refetch();
    if (activeEntityId) void ordersQuery.refetch();
  };

  const handleOrderCreated = React.useCallback(
    (orderId: string) => {
      setToast({
        type: "success",
        text: `Order created — ID ending …${orderId.slice(-8)}`,
      });
    },
    []
  );

  const pendingCount =
    ordersQuery.data?.filter(
      (o) =>
        o.verifimeStatus === "INVITE_SENT" ||
        o.verifimeStatus === "PENDING_INVITE" ||
        o.verifimeStatus === "PROCESSING"
    ).length ?? 0;
  const completedCount =
    ordersQuery.data?.filter((o) => o.verifimeStatus === "COMPLETED").length ??
    0;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50/30 dark:from-zinc-950 dark:to-zinc-900 p-4 md:p-8">
      <div className="max-w-6xl mx-auto space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-white dark:bg-zinc-900 rounded-2xl shadow-lg border border-border/50">
              <ShieldCheck className="w-7 h-7 text-primary" />
            </div>
            <div>
              <h1 className="text-3xl font-black uppercase italic tracking-tight">
                VerifiMe
              </h1>
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">
                KYC / AML Verification
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              disabled={
                connectionQuery.isFetching || ordersQuery.isFetching
              }
              className="gap-2 text-[10px] font-black uppercase tracking-wider"
            >
              <RefreshCw
                className={cn(
                  "w-3.5 h-3.5",
                  (connectionQuery.isFetching || ordersQuery.isFetching) &&
                    "animate-spin"
                )}
              />
              Refresh
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowConnectModal(true)}
              className="gap-2 text-[10px] font-black uppercase tracking-wider"
            >
              <Settings2 className="w-3.5 h-3.5" />
              {isConnected ? "Settings" : "Connect"}
            </Button>
          </div>
        </div>

        {/* Connection loading */}
        {connectionQuery.isLoading && (
          <div className="flex items-center gap-2 text-muted-foreground text-sm py-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            Checking connection…
          </div>
        )}

        {/* Not-connected banner */}
        <AnimatePresence>
          {!connectionQuery.isLoading && !isConnected && (
            <ConnectionBanner onConnect={() => setShowConnectModal(true)} />
          )}
        </AnimatePresence>

        {/* Stats — only when connected */}
        {isConnected && connectionData && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <StatCard
              label="Total Orders"
              value={connectionData.totalOrders}
              color="border-blue-500"
            />
            <StatCard
              label="Total Spent"
              value={formatAud(connectionData.totalSpent)}
              color="border-emerald-500"
            />
            <StatCard
              label="Connected"
              value={formatDate(connectionData.connectedAt)}
              color="border-primary"
            />
          </div>
        )}

        {/* Main content */}
        <div className="bg-white/80 dark:bg-zinc-900/80 backdrop-blur-xl border border-border/40 rounded-3xl p-6 md:p-8 min-h-[400px]">

          {/* Search + new order row */}
          <div className="flex items-center gap-3 mb-6 flex-wrap">
            <form
              onSubmit={handleSearch}
              className="flex items-center gap-2 flex-1 min-w-[200px]"
            >
              <div className="relative flex-1 max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                <Input
                  className="pl-9"
                  placeholder="Enter entity / reference ID…"
                  value={entitySearch}
                  onChange={(e) => setEntitySearch(e.target.value)}
                />
              </div>
              <Button
                type="submit"
                size="sm"
                variant="outline"
                disabled={!entitySearch.trim()}
                className="gap-2 text-[10px] font-black uppercase tracking-wider"
              >
                <Search className="w-3 h-3" />
                Search
              </Button>
            </form>

            <Button
              size="sm"
              disabled={!isConnected}
              onClick={() => setShowNewOrderModal(true)}
              className="gap-2 text-[10px] font-black uppercase tracking-wider ml-auto"
              title={
                !isConnected ? "Connect VerifiMe first" : undefined
              }
            >
              <Plus className="w-3.5 h-3.5" />
              New Verification
            </Button>
          </div>

          {/* Active entity stats */}
          <AnimatePresence>
            {activeEntityId && ordersQuery.data && ordersQuery.data.length > 0 && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="mb-4"
              >
                <div className="flex items-center gap-3 flex-wrap mb-4">
                  <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                    Entity:{" "}
                    <span className="font-mono text-foreground">
                      {activeEntityId}
                    </span>
                  </p>
                  <div className="flex gap-2">
                    <Badge
                      variant="outline"
                      className="text-[10px] font-bold uppercase rounded-full border-blue-400/50 bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-300"
                    >
                      {pendingCount} Active
                    </Badge>
                    <Badge
                      variant="outline"
                      className="text-[10px] font-bold uppercase rounded-full border-emerald-400/50 bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300"
                    >
                      {completedCount} Completed
                    </Badge>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* No entity searched yet */}
          {!activeEntityId && (
            <AnimatePresence>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex flex-col items-center justify-center py-20 text-center"
              >
                <ShieldCheck className="w-14 h-14 text-muted-foreground/20 mb-4" />
                <p className="text-sm font-medium text-muted-foreground">
                  Enter an entity ID above to view its verification orders
                </p>
                <p className="text-xs text-muted-foreground/70 mt-1 max-w-xs">
                  Use a CRM entity ID, client reference, or any internal
                  identifier to look up orders
                </p>
              </motion.div>
            </AnimatePresence>
          )}

          {/* Orders table */}
          {activeEntityId && (
            <AnimatePresence mode="wait">
              <motion.div
                key={activeEntityId}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
              >
                <OrdersTable
                  orders={ordersQuery.data ?? []}
                  isLoading={ordersQuery.isLoading}
                  onNewOrder={() => setShowNewOrderModal(true)}
                  isConnected={isConnected}
                />
              </motion.div>
            </AnimatePresence>
          )}
        </div>
      </div>

      {/* Modals */}
      <ConnectVerifimeModal
        open={showConnectModal}
        onClose={() => {
          setShowConnectModal(false);
          if (!isConnected && connectionQuery.data?.isConnected) {
            setToast({ type: "success", text: "VerifiMe connected successfully!" });
          }
        }}
      />

      <NewOrderModal
        open={showNewOrderModal}
        onClose={() => setShowNewOrderModal(false)}
        initialEntityId={activeEntityId ?? undefined}
        onOrderCreated={handleOrderCreated}
      />

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key="toast"
            initial={{ opacity: 0, y: 16, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.95 }}
            className={cn(
              "fixed bottom-6 right-6 z-[200] rounded-xl px-4 py-3 shadow-xl text-sm font-medium",
              toast.type === "success"
                ? "bg-emerald-600 text-white"
                : "bg-red-600 text-white"
            )}
          >
            {toast.text}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
