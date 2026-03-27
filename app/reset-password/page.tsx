import { Suspense } from "react";

import { PortalHeader } from "@/components/portal-header";
import ResetPasswordForm from "./ResetPasswordForm";

export default function ResetPasswordPage() {
  return (
    <main className="relative min-h-screen bg-background px-6 pt-24 md:px-10">
      <div className="mx-auto w-full max-w-3xl">
        <PortalHeader />
        <Suspense fallback={<div className="mt-6 text-sm text-muted-foreground" />}>
          <ResetPasswordForm />
        </Suspense>
      </div>
    </main>
  );
}

