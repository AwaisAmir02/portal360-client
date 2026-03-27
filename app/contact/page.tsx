import { PortalHeader } from "@/components/portal-header";

export default function ContactPage() {
  return (
    <main className="relative min-h-screen bg-background px-6 pt-24 md:px-10">
      <div className="mx-auto w-full max-w-3xl">
        <PortalHeader />
        <h1 className="mt-8 text-3xl font-semibold tracking-tight text-foreground">
          Contact
        </h1>
        <p className="mt-3 text-muted-foreground">
          This page is ready for your contact form integration.
        </p>
      </div>
    </main>
  );
}

