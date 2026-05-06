"use client";
import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Sparkles,
  Upload,
  User,
  Building2,
  Plus,
  CheckCircle2,
  ExternalLink,
} from "lucide-react";
import {
  useVerifimePricingQuery,
  useCalculatePriceMutation,
  useCreateOrderMutation,
  useAnalyzePdfMutation,
  type VerifimePricingItem,
  type PriceCalculationResult,
  type CreateOrderResult,
  type AnalyzePdfResult,
} from "@/hooks/use-verifime";
import { apiErrorMessage } from "@/lib/api-client";

type OrderStep = 1 | 2 | 3 | "success";

const CATEGORY_META: Record<
  string,
  { label: string; Icon: React.ElementType; color: string }
> = {
  INDIVIDUAL: { label: "Individual", Icon: User, color: "text-blue-600" },
  ORGANISATION: {
    label: "Organisation",
    Icon: Building2,
    color: "text-purple-600",
  },
  ADDITIONAL: {
    label: "Additional Services",
    Icon: Plus,
    color: "text-orange-600",
  },
};

// ─── Step indicator ───────────────────────────────────────────────────────

function StepIndicator({ current }: { current: number }) {
  const steps = ["Verifications", "Client Details", "Review"];
  return (
    <div className="flex items-center gap-1 mb-6">
      {steps.map((label, i) => (
        <React.Fragment key={label}>
          <div className="flex flex-col items-center gap-1 shrink-0">
            <div
              className={cn(
                "w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black transition-colors",
                i + 1 === current
                  ? "bg-primary text-primary-foreground"
                  : i + 1 < current
                    ? "bg-primary/20 text-primary"
                    : "bg-muted text-muted-foreground"
              )}
            >
              {i + 1 < current ? <Check className="w-3 h-3" /> : i + 1}
            </div>
            <span
              className={cn(
                "text-[9px] font-bold uppercase whitespace-nowrap",
                i + 1 === current ? "text-primary" : "text-muted-foreground"
              )}
            >
              {label}
            </span>
          </div>
          {i < steps.length - 1 && (
            <div
              className={cn(
                "flex-1 h-0.5 mb-3",
                i + 1 < current ? "bg-primary/40" : "bg-border/60"
              )}
            />
          )}
        </React.Fragment>
      ))}
    </div>
  );
}

// ─── Pricing item row ─────────────────────────────────────────────────────

function PricingItemRow({
  itemKey,
  item,
  selected,
  quantity,
  onToggle,
  onQtyChange,
  isAiSuggested,
}: {
  itemKey: string;
  item: VerifimePricingItem;
  selected: boolean;
  quantity: number;
  onToggle: () => void;
  onQtyChange: (qty: number) => void;
  isAiSuggested: boolean;
}) {
  return (
    <div
      role="checkbox"
      aria-checked={selected}
      tabIndex={0}
      className={cn(
        "flex items-start gap-3 rounded-xl border p-3 cursor-pointer select-none transition-all",
        selected
          ? "border-primary/40 bg-primary/5 dark:bg-primary/10"
          : "border-border/40 hover:border-border/70 hover:bg-muted/20"
      )}
      onClick={onToggle}
      onKeyDown={(e) => {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          onToggle();
        }
      }}
    >
      {/* Checkbox */}
      <div
        className={cn(
          "mt-0.5 w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 transition-colors",
          selected ? "border-primary bg-primary text-white" : "border-border"
        )}
      >
        {selected && <Check className="w-3 h-3" />}
      </div>

      {/* Label + description */}
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-sm font-semibold leading-tight truncate">
              {item.label}
            </span>
            {isAiSuggested && (
              <span className="shrink-0 inline-flex items-center gap-0.5 text-[9px] font-bold uppercase rounded-full px-1.5 py-0.5 bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400">
                <Sparkles className="w-2.5 h-2.5" />
                AI
              </span>
            )}
          </div>
          <span
            className={cn(
              "text-sm font-bold shrink-0",
              item.isPOA ? "text-muted-foreground" : "text-primary"
            )}
          >
            {item.isPOA ? "POA" : `$${item.price?.toFixed(2)}`}
          </span>
        </div>
        {item.description && (
          <p className="text-xs text-muted-foreground mt-0.5 leading-snug">
            {item.description}
          </p>
        )}
        {item.isPOA && (
          <p className="text-[10px] text-amber-600 dark:text-amber-400 mt-0.5">
            Price on Application — contact VerifiMe for quote
          </p>
        )}
      </div>

      {/* Quantity control — only shown when selected and non-POA */}
      {selected && !item.isPOA && (
        <div
          className="flex items-center gap-1 shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            aria-label="Decrease quantity"
            className="w-5 h-5 rounded border border-border/60 flex items-center justify-center text-xs hover:bg-muted transition-colors"
            onClick={() => onQtyChange(Math.max(1, quantity - 1))}
          >
            −
          </button>
          <span className="text-xs font-bold w-4 text-center">{quantity}</span>
          <button
            type="button"
            aria-label="Increase quantity"
            className="w-5 h-5 rounded border border-border/60 flex items-center justify-center text-xs hover:bg-muted transition-colors"
            onClick={() => onQtyChange(quantity + 1)}
          >
            +
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Price summary ────────────────────────────────────────────────────────

function PriceSummary({ calc }: { calc: PriceCalculationResult }) {
  return (
    <div className="rounded-xl border border-border/40 bg-muted/20 p-4">
      <p className="text-[10px] font-black uppercase tracking-wider text-muted-foreground mb-3">
        Price Summary
      </p>
      <div className="space-y-1">
        {calc.lineItems.map((item) => (
          <div key={item.type} className="flex justify-between text-sm">
            <span className="text-muted-foreground truncate mr-2">
              {item.label}{" "}
              {item.quantity > 1 && (
                <span className="text-xs">× {item.quantity}</span>
              )}
            </span>
            <span className="font-semibold shrink-0">
              ${item.total.toFixed(2)}
            </span>
          </div>
        ))}
        {calc.poaItems.map((item) => (
          <div key={item.type} className="flex justify-between text-sm">
            <span className="text-muted-foreground truncate mr-2">
              {item.label}
            </span>
            <span className="text-muted-foreground shrink-0">POA</span>
          </div>
        ))}
      </div>
      <div className="flex justify-between items-center font-black text-base mt-3 pt-3 border-t border-border/40">
        <span>Total</span>
        <span className="text-primary">
          ${calc.totalAmount.toFixed(2)} {calc.currency}
        </span>
      </div>
      {calc.note && (
        <p className="text-[10px] text-amber-600 dark:text-amber-400 mt-2">
          {calc.note}
        </p>
      )}
    </div>
  );
}

// ─── Main modal ───────────────────────────────────────────────────────────

interface Props {
  open: boolean;
  onClose: () => void;
  initialEntityId?: string;
  onOrderCreated?: (orderId: string) => void;
}

export function NewOrderModal({
  open,
  onClose,
  initialEntityId,
  onOrderCreated,
}: Props) {
  const [step, setStep] = React.useState<OrderStep>(1);
  const [selectedTypes, setSelectedTypes] = React.useState<
    Record<string, number>
  >({});
  const [aiResult, setAiResult] = React.useState<AnalyzePdfResult | null>(
    null
  );
  const [crmEntityId, setCrmEntityId] = React.useState(
    initialEntityId ?? ""
  );
  const [endClientEmail, setEndClientEmail] = React.useState("");
  const [endClientName, setEndClientName] = React.useState("");
  const [endClientPhone, setEndClientPhone] = React.useState("");
  const [priceCalc, setPriceCalc] =
    React.useState<PriceCalculationResult | null>(null);
  const [orderResult, setOrderResult] =
    React.useState<CreateOrderResult | null>(null);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [calcError, setCalcError] = React.useState<string | null>(null);

  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const pricingQuery = useVerifimePricingQuery();
  const calculateMut = useCalculatePriceMutation();
  const createOrderMut = useCreateOrderMutation();
  const analyzePdfMut = useAnalyzePdfMutation();

  // Reset on open/close
  React.useEffect(() => {
    if (!open) {
      setStep(1);
      setSelectedTypes({});
      setAiResult(null);
      setCrmEntityId("");
      setEndClientEmail("");
      setEndClientName("");
      setEndClientPhone("");
      setPriceCalc(null);
      setOrderResult(null);
      setSubmitError(null);
      setCalcError(null);
    } else {
      setCrmEntityId(initialEntityId ?? "");
    }
  }, [open, initialEntityId]);

  // ─── Helpers ────────────────────────────────────────────────────────────

  const pricingByCategory = React.useMemo(() => {
    if (!pricingQuery.data) return {} as Record<string, Array<{ key: string; item: VerifimePricingItem }>>;
    const groups: Record<string, Array<{ key: string; item: VerifimePricingItem }>> = {};
    for (const [key, item] of Object.entries(pricingQuery.data)) {
      if (!groups[item.category]) groups[item.category] = [];
      groups[item.category].push({ key, item });
    }
    return groups;
  }, [pricingQuery.data]);

  const hasChargeable = React.useMemo(() => {
    if (!pricingQuery.data) return false;
    return Object.keys(selectedTypes).some(
      (type) => pricingQuery.data![type] && !pricingQuery.data![type].isPOA
    );
  }, [selectedTypes, pricingQuery.data]);

  const hasOnlyPoa =
    Object.keys(selectedTypes).length > 0 && !hasChargeable;

  const step2Valid =
    crmEntityId.trim().length > 0 &&
    endClientEmail.trim().length > 0 &&
    endClientEmail.includes("@");

  // ─── Handlers ────────────────────────────────────────────────────────────

  const toggleType = (key: string) => {
    setSelectedTypes((prev) => {
      if (prev[key]) {
        const next = { ...prev };
        delete next[key];
        return next;
      }
      return { ...prev, [key]: 1 };
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    analyzePdfMut.mutate(file, {
      onSuccess: (result) => {
        setAiResult(result);
        setSelectedTypes((prev) => {
          const next = { ...prev };
          for (const key of result.suggestedKeys) {
            if (!next[key]) next[key] = 1;
          }
          return next;
        });
      },
    });
  };

  const handleNextStep1 = async () => {
    if (!hasChargeable) return;
    setCalcError(null);
    const items = Object.entries(selectedTypes).map(([type, quantity]) => ({
      type,
      quantity,
    }));
    try {
      const result = await calculateMut.mutateAsync(items);
      setPriceCalc(result);
      setStep(2);
    } catch (err) {
      setCalcError(apiErrorMessage(err));
    }
  };

  const handleSubmit = () => {
    setSubmitError(null);
    const payload = {
      crmEntityId: crmEntityId.trim(),
      endClientEmail: endClientEmail.trim(),
      ...(endClientName.trim() ? { endClientName: endClientName.trim() } : {}),
      ...(endClientPhone.trim()
        ? { endClientPhone: endClientPhone.trim() }
        : {}),
      verificationTypes: Object.entries(selectedTypes).map(
        ([type, quantity]) => ({ type, quantity })
      ),
    };
    createOrderMut.mutate(payload, {
      onSuccess: (data) => {
        setOrderResult(data);
        setStep("success");
        onOrderCreated?.(data.orderId);
      },
      onError: (err) => {
        setSubmitError(apiErrorMessage(err));
      },
    });
  };

  // ─── Dynamic title / subtitle ─────────────────────────────────────────

  function getTitle() {
    if (step === 1) return "Select Verifications";
    if (step === 2) return "Client Details";
    if (step === 3) return "Review & Confirm";
    return "Order Submitted!";
  }

  function getSubtitle() {
    if (step === 1)
      return "Choose verification types or upload a PDF for AI suggestions";
    if (step === 2)
      return "Provide the end client's contact details and entity reference";
    if (step === 3) return "Review your order details before submitting";
    return "The verification invite has been sent to the end client";
  }

  // ─── Footer ───────────────────────────────────────────────────────────

  const footer =
    step === 1 ? (
      <>
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button
          onClick={() => void handleNextStep1()}
          disabled={!hasChargeable || calculateMut.isPending}
          className="gap-2"
        >
          {calculateMut.isPending && (
            <Loader2 className="w-4 h-4 animate-spin" />
          )}
          Next
          <ChevronRight className="w-4 h-4" />
        </Button>
      </>
    ) : step === 2 ? (
      <>
        <Button variant="outline" onClick={() => setStep(1)} className="gap-1">
          <ChevronLeft className="w-4 h-4" />
          Back
        </Button>
        <Button
          onClick={() => setStep(3)}
          disabled={!step2Valid}
          className="gap-2"
        >
          Review Order
          <ChevronRight className="w-4 h-4" />
        </Button>
      </>
    ) : step === 3 ? (
      <>
        <Button variant="outline" onClick={() => setStep(2)} className="gap-1">
          <ChevronLeft className="w-4 h-4" />
          Back
        </Button>
        <Button
          onClick={handleSubmit}
          disabled={createOrderMut.isPending}
          className="gap-2"
        >
          {createOrderMut.isPending && (
            <Loader2 className="w-4 h-4 animate-spin" />
          )}
          Submit Order
        </Button>
      </>
    ) : (
      <Button onClick={onClose}>Close</Button>
    );

  // ─── Render ───────────────────────────────────────────────────────────

  return (
    <CrmModalShell
      open={open}
      title={getTitle()}
      subtitle={getSubtitle()}
      onClose={onClose}
      maxWidth="max-w-2xl"
      bodyClassName="max-h-[72vh] overflow-y-auto px-5 py-4 space-y-4"
      footer={footer}
    >
      {/* Step indicator */}
      {typeof step === "number" && <StepIndicator current={step} />}

      {/* ── Step 1: Select verifications ── */}
      {step === 1 && (
        <div className="space-y-5">
          {/* AI PDF upload section */}
          <div className="rounded-xl border border-border/50 bg-muted/20 p-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-primary shrink-0" />
                <div>
                  <p className="text-sm font-semibold">AI Document Analysis</p>
                  <p className="text-xs text-muted-foreground">
                    Upload a PDF to get AI-powered verification suggestions
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-2 text-xs shrink-0"
                disabled={analyzePdfMut.isPending}
                onClick={() => fileInputRef.current?.click()}
              >
                {analyzePdfMut.isPending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                {analyzePdfMut.isPending ? "Analysing…" : "Upload PDF"}
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={handleFileChange}
              />
            </div>

            {/* AI result */}
            <AnimatePresence>
              {aiResult && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="mt-3 rounded-lg border border-emerald-400/40 bg-emerald-50 dark:bg-emerald-900/10 p-3"
                >
                  <p className="text-xs font-bold text-emerald-800 dark:text-emerald-300 mb-1">
                    Analysis: {aiResult.documentName}
                  </p>
                  <p className="text-xs text-emerald-700 dark:text-emerald-400 leading-snug">
                    {aiResult.aiReasoning}
                  </p>
                  <p className="text-[10px] font-medium text-emerald-600 dark:text-emerald-500 mt-1.5">
                    {aiResult.suggestedKeys.length} verification
                    {aiResult.suggestedKeys.length !== 1 ? "s" : ""}{" "}
                    pre-selected based on the document
                  </p>
                </motion.div>
              )}
              {analyzePdfMut.isError && (
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="mt-3 text-xs text-red-600 dark:text-red-400"
                >
                  Analysis failed: {apiErrorMessage(analyzePdfMut.error)}
                </motion.p>
              )}
            </AnimatePresence>
          </div>

          {/* POA-only warning */}
          {hasOnlyPoa && (
            <p className="text-xs text-amber-700 dark:text-amber-400 rounded-lg border border-amber-300/50 bg-amber-50 dark:bg-amber-900/10 p-3">
              Only POA items selected. Please include at least one fixed-price
              verification to place an order.
            </p>
          )}

          {/* Loading pricing */}
          {pricingQuery.isLoading && (
            <div className="flex items-center justify-center py-10 gap-2 text-muted-foreground">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span className="text-sm">Loading verification types…</span>
            </div>
          )}

          {/* Grouped pricing items */}
          {["INDIVIDUAL", "ORGANISATION", "ADDITIONAL"].map((cat) => {
            const items = pricingByCategory[cat];
            if (!items?.length) return null;
            const meta = CATEGORY_META[cat];
            return (
              <div key={cat}>
                <div className="flex items-center gap-2 mb-2">
                  <meta.Icon className={cn("w-4 h-4", meta.color)} />
                  <p className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">
                    {meta.label}
                  </p>
                </div>
                <div className="space-y-2">
                  {items.map(({ key, item }) => (
                    <PricingItemRow
                      key={key}
                      itemKey={key}
                      item={item}
                      selected={!!selectedTypes[key]}
                      quantity={selectedTypes[key] ?? 1}
                      onToggle={() => toggleType(key)}
                      onQtyChange={(qty) =>
                        setSelectedTypes((prev) => ({ ...prev, [key]: qty }))
                      }
                      isAiSuggested={
                        !!(aiResult?.suggestedKeys.includes(key))
                      }
                    />
                  ))}
                </div>
              </div>
            );
          })}

          {calcError && (
            <p className="rounded-lg bg-red-50 p-3 text-xs text-red-600 dark:bg-red-900/20 dark:text-red-400">
              {calcError}
            </p>
          )}
        </div>
      )}

      {/* ── Step 2: Client details ── */}
      {step === 2 && (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Entity / Client Reference ID <span className="text-red-500">*</span>
            </label>
            <Input
              placeholder="CRM entity ID or internal reference"
              value={crmEntityId}
              onChange={(e) => setCrmEntityId(e.target.value)}
              autoFocus
            />
            <p className="text-[10px] text-muted-foreground">
              The CRM entity or internal reference this verification is for
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              End Client Email <span className="text-red-500">*</span>
            </label>
            <Input
              type="email"
              placeholder="client@example.com"
              value={endClientEmail}
              onChange={(e) => setEndClientEmail(e.target.value)}
            />
            <p className="text-[10px] text-muted-foreground">
              VerifiMe will send the verification invite to this address
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              End Client Name{" "}
              <span className="text-[10px] font-normal text-muted-foreground">
                (optional)
              </span>
            </label>
            <Input
              placeholder="Full name"
              value={endClientName}
              onChange={(e) => setEndClientName(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              End Client Phone{" "}
              <span className="text-[10px] font-normal text-muted-foreground">
                (optional)
              </span>
            </label>
            <Input
              type="tel"
              placeholder="+61 4xx xxx xxx"
              value={endClientPhone}
              onChange={(e) => setEndClientPhone(e.target.value)}
            />
          </div>

          {priceCalc && <PriceSummary calc={priceCalc} />}
        </div>
      )}

      {/* ── Step 3: Review & confirm ── */}
      {step === 3 && priceCalc && (
        <div className="space-y-4">
          {/* Selected verifications */}
          <div className="rounded-xl border border-border/40 bg-muted/10 p-4 space-y-2">
            <p className="text-[10px] font-black uppercase tracking-wider text-muted-foreground mb-3">
              Verifications Selected
            </p>
            {priceCalc.lineItems.map((item) => (
              <div key={item.type} className="flex justify-between text-sm">
                <span>
                  {item.label}{" "}
                  {item.quantity > 1 && (
                    <span className="text-muted-foreground text-xs">
                      × {item.quantity}
                    </span>
                  )}
                </span>
                <span className="font-semibold">${item.total.toFixed(2)}</span>
              </div>
            ))}
            {priceCalc.poaItems.map((item) => (
              <div
                key={item.type}
                className="flex justify-between text-sm text-muted-foreground"
              >
                <span>{item.label}</span>
                <span>POA</span>
              </div>
            ))}
            <div className="flex justify-between font-black text-base pt-3 mt-1 border-t border-border/40">
              <span>Total Charge</span>
              <span className="text-primary">
                ${priceCalc.totalAmount.toFixed(2)} {priceCalc.currency}
              </span>
            </div>
          </div>

          {/* Client details */}
          <div className="rounded-xl border border-border/40 bg-muted/10 p-4 space-y-2">
            <p className="text-[10px] font-black uppercase tracking-wider text-muted-foreground mb-3">
              Client Details
            </p>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <span className="text-muted-foreground">Entity ID</span>
              <span className="font-medium truncate">{crmEntityId}</span>
              <span className="text-muted-foreground">Email</span>
              <span className="font-medium truncate">{endClientEmail}</span>
              {endClientName && (
                <>
                  <span className="text-muted-foreground">Name</span>
                  <span className="font-medium">{endClientName}</span>
                </>
              )}
              {endClientPhone && (
                <>
                  <span className="text-muted-foreground">Phone</span>
                  <span className="font-medium">{endClientPhone}</span>
                </>
              )}
            </div>
          </div>

          <p className="text-xs text-muted-foreground rounded-lg border border-border/40 bg-muted/20 p-3">
            By submitting, your account will be charged{" "}
            <strong>${priceCalc.totalAmount.toFixed(2)} AUD</strong> and a
            verification invite will be sent to{" "}
            <strong>{endClientEmail}</strong>.
          </p>

          {submitError && (
            <p className="rounded-lg bg-red-50 p-3 text-xs text-red-600 dark:bg-red-900/20 dark:text-red-400">
              {submitError}
            </p>
          )}
        </div>
      )}

      {/* ── Success state ── */}
      {step === "success" && orderResult && (
        <div className="flex flex-col items-center text-center py-6 gap-4">
          <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center">
            <CheckCircle2 className="w-9 h-9 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div>
            <p className="text-lg font-black">Order Created!</p>
            <p className="text-sm text-muted-foreground mt-1">
              Reference: <strong>{orderResult.referenceId}</strong>
            </p>
          </div>

          <div className="w-full rounded-xl border border-border/40 bg-muted/10 p-4 text-left space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Total Charged</span>
              <span className="font-bold">
                ${orderResult.totalCharged.toFixed(2)}{" "}
                {orderResult.currency}
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Invite Sent</span>
              <Badge
                variant="outline"
                className={cn(
                  "text-[10px] font-bold uppercase rounded-full",
                  orderResult.inviteSent
                    ? "border-emerald-400/50 bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300"
                    : "border-amber-400/50 bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-300"
                )}
              >
                {orderResult.inviteSent ? "Sent" : "Pending"}
              </Badge>
            </div>
            {orderResult.stripePaymentIntentId && (
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Payment</span>
                <span className="font-mono text-xs text-muted-foreground truncate max-w-[160px]">
                  {orderResult.stripePaymentIntentId}
                </span>
              </div>
            )}
          </div>

          <p className="text-xs text-muted-foreground">
            The end client will receive a VerifiMe verification link via email.
            Check the Orders section to track progress.
          </p>
        </div>
      )}
    </CrmModalShell>
  );
}
