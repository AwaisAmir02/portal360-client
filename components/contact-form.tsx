"use client";

import { useState, useRef } from "react";
import { Send, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { PhoneInput } from "@/components/ui/phone-input";
import { cn } from "@/lib/utils";

type FormState = "idle" | "submitting" | "success" | "error";

type FormData = {
  firstName: string;
  lastName: string;
  businessName: string;
  email: string;
  phone: string;
  message: string;
};

const INITIAL: FormData = {
  firstName: "",
  lastName: "",
  businessName: "",
  email: "",
  phone: "",
  message: "",
};

/* ── Reusable labelled field wrapper ── */
function Field({
  label,
  required,
  children,
  error,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
  error?: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-sm font-medium text-foreground">
        {label}
        {required && <span className="ml-0.5 text-destructive">*</span>}
      </label>
      {children}
      {error && (
        <p className="flex items-center gap-1 text-xs text-destructive">
          <AlertCircle className="size-3 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}

/* ── Shared input class ── */
const inputCls =
  "h-11 w-full rounded-xl border border-border/80 bg-background px-3.5 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-all focus:border-primary/60 focus:ring-3 focus:ring-primary/15 disabled:opacity-50 dark:bg-input/30";

export function ContactForm() {
  const [form, setForm] = useState<FormData>(INITIAL);
  const [errors, setErrors] = useState<Partial<FormData>>({});
  const [status, setStatus] = useState<FormState>("idle");
  const [captchaChecked, setCaptchaChecked] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const set = (field: keyof FormData) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: "" }));
  };

  const validate = (): boolean => {
    const errs: Partial<FormData> = {};
    if (!form.firstName.trim()) errs.firstName = "First name is required";
    if (!form.lastName.trim()) errs.lastName = "Last name is required";
    if (!form.email.trim()) {
      errs.email = "Email is required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      errs.email = "Enter a valid email address";
    }
    if (!form.message.trim()) errs.message = "Message is required";
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    if (!captchaChecked) {
      alert("Please confirm you're not a robot.");
      return;
    }

    setStatus("submitting");
    try {
      // Replace with your actual API endpoint
      await new Promise((res) => setTimeout(res, 1400));
      setStatus("success");
      setForm(INITIAL);
      setCaptchaChecked(false);
    } catch {
      setStatus("error");
    }
  };

  /* ── Success state ── */
  if (status === "success") {
    return (
      <div className="flex flex-col items-center gap-5 py-12 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/10">
          <CheckCircle2 className="size-8 text-emerald-500" strokeWidth={1.8} />
        </div>
        <div>
          <h3 className="text-lg font-semibold text-foreground">
            Message sent!
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Thanks for reaching out. We'll get back to you shortly.
          </p>
        </div>
        <button
          onClick={() => setStatus("idle")}
          className="mt-2 inline-flex h-9 items-center justify-center rounded-full border border-border bg-muted/50 px-5 text-xs font-semibold text-foreground transition hover:bg-muted"
        >
          Send another message
        </button>
      </div>
    );
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">

      {/* Row 1: First Name + Last Name */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="First Name" required error={errors.firstName}>
          <input
            type="text"
            placeholder="Jane"
            value={form.firstName}
            onChange={set("firstName")}
            className={cn(inputCls, errors.firstName && "border-destructive focus:ring-destructive/20")}
          />
        </Field>
        <Field label="Last Name" required error={errors.lastName}>
          <input
            type="text"
            placeholder="Smith"
            value={form.lastName}
            onChange={set("lastName")}
            className={cn(inputCls, errors.lastName && "border-destructive focus:ring-destructive/20")}
          />
        </Field>
      </div>

      {/* Row 2: Business Name + Email */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Business Name">
          <input
            type="text"
            placeholder="Smith & Co Accounting"
            value={form.businessName}
            onChange={set("businessName")}
            className={inputCls}
          />
        </Field>
        <Field label="Email" required error={errors.email}>
          <input
            type="email"
            placeholder="jane@smithco.com.au"
            value={form.email}
            onChange={set("email")}
            className={cn(inputCls, errors.email && "border-destructive focus:ring-destructive/20")}
          />
        </Field>
      </div>

      {/* Row 3: Contact Number */}
      <Field label="Contact Number">
        <PhoneInput
          value={form.phone}
          onChange={(val) => setForm((prev) => ({ ...prev, phone: val }))}
        />
      </Field>

      {/* Row 4: Message */}
      <Field label="Message" required error={errors.message}>
        <textarea
          rows={5}
          placeholder="Tell us about your practice and how we can help…"
          value={form.message}
          onChange={set("message")}
          className={cn(
            "w-full resize-y rounded-xl border border-border/80 bg-background px-3.5 py-3 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-all focus:border-primary/60 focus:ring-3 focus:ring-primary/15 dark:bg-input/30",
            errors.message && "border-destructive focus:ring-destructive/20",
          )}
        />
      </Field>

      {/* Captcha-style checkbox */}
      <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/40 px-4 py-3">
        <button
          type="button"
          role="checkbox"
          aria-checked={captchaChecked}
          onClick={() => setCaptchaChecked((v) => !v)}
          className={cn(
            "flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 transition-all",
            captchaChecked
              ? "border-primary bg-primary"
              : "border-border bg-background hover:border-primary/60",
          )}
        >
          {captchaChecked && (
            <svg
              className="size-3 text-primary-foreground"
              viewBox="0 0 12 12"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="2,6 5,9 10,3" />
            </svg>
          )}
        </button>
        <span className="text-sm text-foreground">I'm not a robot</span>
        {/* reCAPTCHA branding placeholder */}
        <div className="ml-auto flex flex-col items-center gap-0.5">
          <div className="flex gap-0.5">
            {[...Array(9)].map((_, i) => (
              <div
                key={i}
                className="h-1.5 w-1.5 rounded-sm"
                style={{
                  backgroundColor: `hsl(${200 + i * 15}, 60%, ${40 + i * 4}%)`,
                  opacity: 0.7,
                }}
              />
            ))}
          </div>
          <p className="text-[9px] font-medium text-muted-foreground">reCAPTCHA</p>
          <p className="text-[8px] text-muted-foreground/60">Privacy · Terms</p>
        </div>
      </div>

      {/* Error banner */}
      {status === "error" && (
        <div className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          <AlertCircle className="size-4 shrink-0" />
          Something went wrong. Please try again or email us directly.
        </div>
      )}

      {/* Submit */}
      <button
        type="submit"
        disabled={status === "submitting"}
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-sm transition hover:opacity-90 disabled:opacity-60 sm:w-auto sm:min-w-[180px]"
      >
        {status === "submitting" ? (
          <>
            <Loader2 className="size-4 animate-spin" />
            Sending…
          </>
        ) : (
          <>
            Send Message
            <Send className="size-4" />
          </>
        )}
      </button>

    </form>
  );
}
