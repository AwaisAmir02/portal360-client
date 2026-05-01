import { PortalHeader } from "@/components/portal-header";
import { PortalFooter } from "@/components/portal-footer";
import { Smartphone, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Mobile App",
  description: "Access Portal 360 on iOS and Android. Manage clients, tasks, approvals and communication on the go.",
};

const mobileFeatures = [
  "Access clients on the go",
  "Communicate instantly",
  "Manage tasks & approvals",
  "eSign documents",
  "View files & records",
  "Secure client portal",
  "Push notifications",
  "Offline access to key data",
];

export default function MobilePage() {
  return (
    <main className="relative min-h-screen bg-background">
      <PortalHeader />
      <div className="pt-16">
        <section className="relative overflow-hidden border-b border-border/60 bg-background px-6 py-20 md:px-10 md:py-28">
          {/* Glow */}
          <div className="pointer-events-none absolute left-1/2 top-0 h-64 w-[600px] -translate-x-1/2 rounded-full bg-primary/5 blur-3xl" />

          <div className="relative mx-auto max-w-6xl">
            <div className="flex flex-col items-center gap-12 md:flex-row md:items-center">

              {/* Left content */}
              <div className="flex flex-1 flex-col items-center text-center md:items-start md:text-left">
                <div
                  className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl shadow-lg"
                  style={{ background: "linear-gradient(135deg, #8B5CF6, #3A67EC)" }}
                >
                  <Smartphone className="size-7 text-white" strokeWidth={1.8} />
                </div>
                <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-primary">
                  Mobile Access
                </p>
                <h1 className="text-3xl font-bold tracking-tight text-foreground md:text-4xl lg:text-5xl">
                  Work anytime, anywhere.
                </h1>
                <p className="mt-4 max-w-md text-base leading-relaxed text-muted-foreground">
                  Access clients on the go, communicate instantly, and manage tasks
                  and approvals — all from your iOS or Android device.
                </p>

                {/* Feature grid */}
                <div className="mt-8 grid w-full max-w-sm grid-cols-2 gap-2.5">
                  {mobileFeatures.map((feat) => (
                    <div
                      key={feat}
                      className="flex items-center gap-2 rounded-xl border border-border bg-muted/50 px-3 py-2.5"
                    >
                      <CheckCircle2 className="size-3.5 shrink-0 text-primary" strokeWidth={2} />
                      <span className="text-xs font-medium leading-tight text-foreground">{feat}</span>
                    </div>
                  ))}
                </div>

                {/* CTA */}
                <div className="mt-8 flex flex-wrap gap-3">
                  <Link
                    href="/get-started"
                    className="inline-flex h-11 items-center rounded-full px-6 text-sm font-semibold text-white shadow-md transition hover:opacity-90"
                    style={{ background: "linear-gradient(135deg, #8B5CF6 0%, #3A67EC 100%)" }}
                  >
                    Start Free Trial
                  </Link>
                  <Link
                    href="/contact"
                    className="inline-flex h-11 items-center rounded-full border border-border bg-background px-6 text-sm font-semibold text-foreground transition hover:bg-muted"
                  >
                    Book a Demo
                  </Link>
                </div>
              </div>

              {/* Right — phone mockups */}
              <div className="relative flex shrink-0 items-center justify-center md:w-[420px] lg:w-[480px]">
                <div className="absolute h-80 w-80 rounded-full border border-primary/20 lg:h-96 lg:w-96"
                  style={{ animation: "spin 18s linear infinite" }} />
                <div className="absolute h-64 w-64 rounded-full border border-dashed border-primary/30 lg:h-72 lg:w-72"
                  style={{ animation: "spin 12s linear infinite reverse" }} />
                <div className="absolute h-56 w-56 rounded-full bg-primary/10 blur-3xl" />

                <div className="absolute right-2 top-0 z-10 w-[155px] lg:w-[172px]"
                  style={{ transform: "rotate(12deg) translateY(-10px) translateX(20px)" }}>
                  <img src="/P360_Mockup/P360_iPhone.png" alt="Portal 360 iOS App"
                    className="h-auto w-full object-contain drop-shadow-2xl" />
                </div>
                <div className="relative z-20 w-[155px] lg:w-[172px]"
                  style={{ transform: "rotate(-8deg) translateY(10px) translateX(-20px)" }}>
                  <img src="/P360_Mockup/P360_Android.png" alt="Portal 360 Android App"
                    className="h-auto w-full object-contain drop-shadow-2xl" />
                </div>
              </div>
            </div>

            {/* QR codes */}
            <div className="mt-16 flex flex-wrap items-start justify-center gap-6">
              <div className="flex flex-col items-center gap-2.5 rounded-2xl border border-border bg-card p-5 shadow-sm">
                <p className="text-sm font-semibold text-foreground">Download for iOS</p>
                <div className="overflow-hidden rounded-xl border border-border bg-white p-2">
                  <img src="/Apps Qr code/iosapp.png" alt="iOS QR code"
                    className="h-[120px] w-[120px] object-contain" />
                </div>
                <p className="text-xs text-muted-foreground">Scan with your iPhone camera</p>
              </div>
              <div className="flex flex-col items-center gap-2.5 rounded-2xl border border-border bg-card p-5 shadow-sm">
                <p className="text-sm font-semibold text-foreground">Download for Android</p>
                <div className="overflow-hidden rounded-xl border border-border bg-white p-2">
                  <img src="/Apps Qr code/Android-app-qr-code.png" alt="Android QR code"
                    className="h-[120px] w-[120px] object-contain" />
                </div>
                <p className="text-xs text-muted-foreground">Scan with your Android camera</p>
              </div>
            </div>
          </div>
        </section>
      </div>
      <PortalFooter />
    </main>
  );
}
