"use client";
import * as React from "react";
import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { apiErrorMessage } from "@/lib/api-client";
import { useQueryClient } from "@tanstack/react-query";
import {
  Loader2,
  Upload,
  CheckSquare,
  Square,
  ShieldCheck,
  ExternalLink,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  FileText,
  CreditCard,
} from "lucide-react";
import {
  useVerifimeOnboardingStatusQuery,
  useVerifimeOnboardingInitMutation,
  useVerifimeUploadProgramMutation,
  useVerifimeConsentMutation,
  useVerifimePaymentMutation,
  useVerifimePaymentConfirmMutation,
  useVerifimeFinalizeMutation,
  verifimeQk,
} from "@/hooks/use-verifime";

type OnboardingStep = 1 | "2a" | "2b" | 3 | 4 | 5 | "done";

interface Props {
  open: boolean;
  onClose: () => void;
}

function StepDots({ step }: { step: OnboardingStep }) {
  const steps: OnboardingStep[] = [1, "2a", 3, 4, 5];
  const current = step === "2b" ? "2a" : step === "done" ? 5 : step;
  const currentIndex = steps.indexOf(current as OnboardingStep);
  const labels = ["Program Type", "Upload", "Consent", "Payment", "Activate"];
  return (
    <div className="flex items-center gap-1 mb-5">
      {labels.map((label, i) => (
        <React.Fragment key={label}>
          <div className="flex flex-col items-center gap-1 shrink-0">
            <div className={cn(
              "w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold transition-colors",
              i < currentIndex ? "bg-emerald-600/20 text-emerald-700" :
                i === currentIndex ? "bg-emerald-600 text-white" :
                  "bg-muted text-muted-foreground"
            )}>
              {i < currentIndex ? "✓" : i + 1}
            </div>
            <span className={cn(
              "text-[9px] font-semibold uppercase whitespace-nowrap hidden sm:block",
              i === currentIndex ? "text-emerald-700 dark:text-emerald-400" : "text-muted-foreground"
            )}>{label}</span>
          </div>
          {i < labels.length - 1 && (
            <div className={cn("flex-1 h-0.5 mb-3", i < currentIndex ? "bg-emerald-600/40" : "bg-border/60")} />
          )}
        </React.Fragment>
      ))}
    </div>
  );
}

export function VerifimeOnboardingModal({ open, onClose }: Props) {
  const qc = useQueryClient();
  const [step, setStep] = React.useState<OnboardingStep>(1);
  const [programType, setProgramType] = React.useState<"existing" | "new" | null>(null);
  const [uploadedFile, setUploadedFile] = React.useState<File | null>(null);
  const [uploadResult, setUploadResult] = React.useState<{ aiSummary: string; riskFactorsCount: number } | null>(null);
  const [consent1, setConsent1] = React.useState(false);
  const [consent2, setConsent2] = React.useState(false);
  const [finalizeResult, setFinalizeResult] = React.useState<{ recommendedChecksCount: number } | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const statusQuery = useVerifimeOnboardingStatusQuery(open);
  const initMut = useVerifimeOnboardingInitMutation();
  const uploadMut = useVerifimeUploadProgramMutation();
  const consentMut = useVerifimeConsentMutation();
  const paymentMut = useVerifimePaymentMutation();
  const paymentConfirmMut = useVerifimePaymentConfirmMutation();
  const finalizeMut = useVerifimeFinalizeMutation();

  const hasResumed = React.useRef(false);

  React.useEffect(() => {
    if (!open) {
      hasResumed.current = false; 
      return;
    }
    if (!statusQuery.data || hasResumed.current) return;

    hasResumed.current = true; 

    const s = statusQuery.data;
    if (s.isComplete) { setStep("done"); return; }
    if (s.paymentDone) { setStep(5); return; }
    if (s.consentGiven) { setStep(4); return; }
    if (s.programUploaded) { setStep(3); return; }
    if (s.programType) {
      setProgramType(s.programType);
      setStep(s.programType === "new" ? "2b" : "2a");
      return;
    }
  }, [open, statusQuery.data]);

  React.useEffect(() => {
    if (!open) {
      setStep(1);
      setProgramType(null);
      setUploadedFile(null);
      setUploadResult(null);
      setConsent1(false);
      setConsent2(false);
      setFinalizeResult(null);
      setError(null);
    }
  }, [open]);

  const handleInit = async () => {
    if (!programType) return;
    setError(null);

    try {
      await initMut.mutateAsync({ programType });

      if (programType === "new") {
        setStep("2b");
      } else {
        setStep("2a");
      }
    } catch (e) {
      setError(apiErrorMessage(e));
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    setUploadedFile(file);
    setUploadResult(null);
    setError(null);
    try {
      const result = await uploadMut.mutateAsync(file);
      setUploadResult(result);
    } catch (e) {
      setError(apiErrorMessage(e));
    }
  };

  const handleConsent = async () => {
    setError(null);
    try {
      await consentMut.mutateAsync({ consents: ["verification_checks", "aml_ctf_terms"] });
      setStep(4);
    } catch (e) {
      setError(apiErrorMessage(e));
    }
  };

  const handlePayment = async () => {
    setError(null);
    try {
      const result = await paymentMut.mutateAsync();
      if (result.success) {
        setStep(5);
        return;
      }
      if (result.clientSecret && result.paymentIntentId) {
        const stripeKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
        const stripeGlobal = (window as unknown as { Stripe?: (key: string) => { confirmCardPayment: (secret: string) => Promise<{ error?: { message?: string } }> } }).Stripe;
        if (stripeGlobal && stripeKey) {
          const stripe = stripeGlobal(stripeKey);
          const confirmResult = await stripe.confirmCardPayment(result.clientSecret);
          if (confirmResult.error) {
            setError(confirmResult.error.message ?? "Payment failed");
            return;
          }
          await paymentConfirmMut.mutateAsync({ paymentIntentId: result.paymentIntentId });
          setStep(5);
        } else {
          setError("Payment processing is not available. Please try again or contact support.");
        }
      }
    } catch (e) {
      setError(apiErrorMessage(e));
    }
  };

  const handleFinalize = async () => {
    setError(null);
    try {
      const result = await finalizeMut.mutateAsync();
      setFinalizeResult({ recommendedChecksCount: result.recommendedChecksCount });
      setStep("done");
      void qc.invalidateQueries({ queryKey: verifimeQk.connection });
    } catch (e) {
      setError(apiErrorMessage(e));
    }
  };

  const getTitle = () => {
    if (step === 1) return "Connect VerifiMe";
    if (step === "2a") return "Upload AML/CTF Program";
    if (step === "2b") return "Create Your AML/CTF Program on AUSTRAC";
    if (step === 3) return "Consent & Compliance";
    if (step === 4) return "Activation Fee";
    if (step === 5) return "Activating Connection";
    return "VerifiMe Connected!";
  };

  const getSubtitle = () => {
    if (step === 1) return "AML/CTF compliant identity verification for Australian businesses";
    if (step === "2a") return "Upload your existing AUSTRAC AML/CTF program document";
    if (step === "2b") return "Create your AML/CTF program on AUSTRAC, then come back to upload it";
    if (step === 3) return "These consents are required for compliance purposes";
    if (step === 4) return "One-time connection fee";
    if (step === 5) return "Setting up your VerifiMe connection";
    return "Your AML/CTF compliance hub is ready";
  };

  const renderFooter = () => {
    if (step === 1) return (
      <>
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button
          className="bg-emerald-600 text-white hover:bg-emerald-700 gap-2"
          disabled={!programType || initMut.isPending}
          onClick={() => void handleInit()}
        >
          {initMut.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
          Continue <ChevronRight className="size-4" />
        </Button>
      </>
    );
    if (step === "2a") return (
      <>
        <Button variant="outline" onClick={() => setStep(1)} className="gap-1"><ChevronLeft className="size-4" />Back</Button>
        <Button
          className="bg-emerald-600 text-white hover:bg-emerald-700 gap-2"
          disabled={!uploadResult}
          onClick={() => setStep(3)}
        >
          Continue to Consent <ChevronRight className="size-4" />
        </Button>
      </>
    );
    if (step === "2b") return (
      <>
        <Button variant="outline" onClick={() => setStep(1)} className="gap-1"><ChevronLeft className="size-4" />Back</Button>
        <Button className="bg-emerald-600 text-white hover:bg-emerald-700 gap-2" onClick={() => setStep("2a")}>
          I&apos;ve Created My Program — Upload Now <ChevronRight className="size-4" />
        </Button>
      </>
    );
    if (step === 3) return (
      <>
        <Button variant="outline" onClick={() => setStep(programType === "new" ? "2b" : "2a")} className="gap-1"><ChevronLeft className="size-4" />Back</Button>
        <Button
          className="bg-emerald-600 text-white hover:bg-emerald-700 gap-2"
          disabled={!consent1 || !consent2 || consentMut.isPending}
          onClick={() => void handleConsent()}
        >
          {consentMut.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
          Continue <ChevronRight className="size-4" />
        </Button>
      </>
    );
    if (step === 4) return (
      <>
        <Button variant="outline" onClick={() => setStep(3)} className="gap-1"><ChevronLeft className="size-4" />Back</Button>
        <Button
          className="bg-emerald-600 text-white hover:bg-emerald-700 gap-2"
          disabled={paymentMut.isPending || paymentConfirmMut.isPending}
          onClick={() => void handlePayment()}
        >
          {(paymentMut.isPending || paymentConfirmMut.isPending) ? <Loader2 className="size-4 animate-spin" /> : <CreditCard className="size-4" />}
          Pay AUD $29.00
        </Button>
      </>
    );
    if (step === 5) return (
      <Button
        className="bg-emerald-600 text-white hover:bg-emerald-700 gap-2"
        disabled={finalizeMut.isPending}
        onClick={() => void handleFinalize()}
      >
        {finalizeMut.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
        Activate Now
      </Button>
    );
    return <Button className="bg-emerald-600 text-white hover:bg-emerald-700" onClick={onClose}>Go to VerifiMe Dashboard</Button>;
  };

  return (
    <CrmModalShell
      open={open}
      title={getTitle()}
      subtitle={getSubtitle()}
      onClose={onClose}
      maxWidth="max-w-xl"
      bodyClassName="max-h-[70vh] overflow-y-auto px-5 py-4"
      footer={renderFooter()}
    >
      {step !== "done" && <StepDots step={step} />}

      {/* Step 1: Program Type Selection */}
      {step === 1 && (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">Select how you want to set up your AML/CTF program:</p>
          {[
            { value: "existing" as const, title: "I have an existing AUSTRAC AML/CTF program", subtitle: "Upload your document for AI analysis" },
            { value: "new" as const, title: "I need to create a new program", subtitle: "We'll guide you through a 5-step process" },
          ].map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setProgramType(opt.value)}
              className={cn(
                "w-full rounded-xl border p-4 text-left transition-all",
                programType === opt.value
                  ? "border-emerald-500/60 bg-emerald-500/8"
                  : "border-border/60 hover:border-border hover:bg-muted/20"
              )}
            >
              <div className="flex items-center gap-3">
                <div className={cn("flex size-5 shrink-0 items-center justify-center rounded border-2 transition-colors",
                  programType === opt.value ? "border-emerald-600 bg-emerald-600" : "border-border"
                )}>
                  {programType === opt.value && <CheckSquare className="size-3 text-white" />}
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">{opt.title}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{opt.subtitle}</p>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Step 2A: Upload Existing Program */}
      {step === "2a" && (
        <div className="space-y-4">
          <div
            className={cn(
              "rounded-xl border-2 border-dashed p-6 text-center cursor-pointer transition-colors",
              uploadMut.isPending ? "border-emerald-500/40 bg-emerald-500/5" :
                uploadedFile ? "border-emerald-500/60 bg-emerald-500/8" :
                  "border-border/60 hover:border-border"
            )}
            onClick={() => fileInputRef.current?.click()}
          >
            {uploadMut.isPending ? (
              <div className="flex flex-col items-center gap-2">
                <Loader2 className="size-8 text-emerald-600 animate-spin" />
                <p className="text-sm font-medium text-emerald-700">Analysing your document…</p>
              </div>
            ) : uploadedFile ? (
              <div className="flex flex-col items-center gap-2">
                <FileText className="size-8 text-emerald-600" />
                <p className="text-sm font-medium text-foreground">{uploadedFile.name}</p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <Upload className="size-8 text-muted-foreground/50" />
                <p className="text-sm font-medium text-foreground">Click to upload your program document</p>
                <p className="text-xs text-muted-foreground">PDF, DOC, DOCX, TXT — max 10MB</p>
              </div>
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.doc,.docx,.txt,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
            className="hidden"
            onChange={(e) => void handleFileChange(e)}
          />
          {uploadResult && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/8 p-4 space-y-2">
              <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">AI Analysis Complete</p>
              <p className="text-xs text-muted-foreground leading-relaxed">{uploadResult.aiSummary}</p>
              <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                {uploadResult.riskFactorsCount} risk factor{uploadResult.riskFactorsCount !== 1 ? "s" : ""} identified
              </p>
            </div>
          )}
        </div>
      )}

      {/* Step 2B: Create New Program — UI guide only, no API call */}
      {step === "2b" && (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground leading-relaxed">
            We&apos;ll guide you step-by-step to create your AML/CTF Program on AUSTRAC. Once completed, come back here and upload your program for verification.
          </p>

          <div className="rounded-xl border border-border/60 bg-muted/10 p-4 space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Step-by-Step Guide</p>

            {/* Step 1 with inline Open AUSTRAC button */}
            <div className="flex items-start gap-3">
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-600/15 text-[10px] font-bold text-emerald-700">1</span>
              <div className="flex-1 space-y-1.5">
                <p className="text-sm text-foreground">Go to AUSTRAC website</p>
                <a
                  href="https://www.austrac.gov.au"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border/60 bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted transition-colors"
                >
                  <ExternalLink className="size-3.5" />
                  Open AUSTRAC Website
                </a>
              </div>
            </div>

            {/* Steps 2–9 */}
            {[
              { n: 2, text: "Create or login to your AUSTRAC account" },
              { n: 3, text: 'Navigate to "AML/CTF Program" section' },
              { n: 4, text: "Fill in your business details" },
              { n: 5, text: "Define your customer types" },
              { n: 6, text: "Add risk assessment" },
              { n: 7, text: "Define controls & monitoring" },
              { n: 8, text: "Assign a compliance officer" },
              { n: 9, text: "Download your completed program as PDF or DOC" },
            ].map((s) => (
              <div key={s.n} className="flex items-start gap-3">
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-600/15 text-[10px] font-bold text-emerald-700">{s.n}</span>
                <p className="text-sm text-foreground">{s.text}</p>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-amber-500/30 bg-amber-500/8 p-3">
            <p className="text-xs text-amber-800 dark:text-amber-300">
              Make sure your document is complete and accurate. Our AI will analyse it after upload.
            </p>
          </div>
        </div>
      )}

      {/* Step 3: Consent */}
      {step === 3 && (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">Both consents are required to proceed.</p>
          {[
            {
              checked: consent1,
              set: setConsent1,
              text: "I consent to verification checks being conducted on my clients on behalf of my organisation",
            },
            {
              checked: consent2,
              set: setConsent2,
              text: "I accept the AML/CTF Terms and Conditions and confirm this organisation is registered with AUSTRAC",
            },
          ].map((c, i) => (
            <button
              key={i}
              type="button"
              onClick={() => c.set(!c.checked)}
              className="flex items-start gap-3 w-full rounded-xl border border-border/60 p-4 text-left hover:bg-muted/20 transition-colors"
            >
              {c.checked ? <CheckSquare className="size-5 shrink-0 text-emerald-600 mt-0.5" /> : <Square className="size-5 shrink-0 text-muted-foreground mt-0.5" />}
              <p className="text-sm text-foreground">{c.text}</p>
            </button>
          ))}
          <p className="text-xs text-muted-foreground rounded-lg border border-border/40 bg-muted/20 p-3">
            These consents are recorded with your IP address and timestamp for compliance purposes.
          </p>
        </div>
      )}

      {/* Step 4: Payment */}
      {step === 4 && (
        <div className="space-y-4">
          <div className="rounded-xl border border-border/60 bg-muted/10 p-4 space-y-3">
            <div className="flex justify-between items-center">
              <p className="text-sm font-semibold text-foreground">VerifiMe Connection Fee</p>
              <p className="text-lg font-bold text-foreground">AUD $29.00</p>
            </div>
            <p className="text-xs text-muted-foreground">Includes AUSTRAC program setup and platform activation</p>
            <div className="border-t border-border/60 pt-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">One-time fee</span>
                <span className="font-semibold">$29.00</span>
              </div>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            By clicking Pay, you authorise a one-time charge of AUD $29.00 to activate your VerifiMe connection.
          </p>
        </div>
      )}

      {/* Step 5: Finalizing */}
      {step === 5 && (
        <div className="space-y-4 py-4 text-center">
          {finalizeMut.isPending ? (
            <>
              <Loader2 className="size-12 animate-spin text-emerald-600 mx-auto" />
              <p className="text-base font-semibold text-foreground">Activating your VerifiMe connection…</p>
              <div className="space-y-1 text-sm text-muted-foreground">
                <p>Building risk mappings…</p>
                <p>Activating connection…</p>
              </div>
            </>
          ) : (
            <>
              <div className="size-12 rounded-full bg-emerald-500/15 flex items-center justify-center mx-auto">
                <ShieldCheck className="size-7 text-emerald-600" />
              </div>
              <p className="text-base font-semibold text-foreground">Ready to activate!</p>
              <p className="text-sm text-muted-foreground">Click Activate Now to complete your VerifiMe connection setup.</p>
            </>
          )}
        </div>
      )}

      {/* Done */}
      {step === "done" && (
        <div className="flex flex-col items-center text-center py-4 gap-4">
          <div className="size-16 rounded-full bg-emerald-500/15 flex items-center justify-center">
            <CheckCircle2 className="size-9 text-emerald-600" />
          </div>
          <div>
            <p className="text-lg font-bold text-foreground">VerifiMe is now connected!</p>
            {finalizeResult && (
              <p className="text-sm text-muted-foreground mt-1">
                {finalizeResult.recommendedChecksCount} recommended verification check{finalizeResult.recommendedChecksCount !== 1 ? "s" : ""} configured
              </p>
            )}
          </div>
          <p className="text-sm text-muted-foreground max-w-xs">
            Your AML/CTF compliance hub is active. You can now run verification checks directly from client records.
          </p>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/8 p-3 text-xs text-destructive">
          {error}
        </div>
      )}
    </CrmModalShell>
  );
}
