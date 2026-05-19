"use client";

import dynamic from "next/dynamic";
import { Suspense } from "react";
import { PortalPageLoader } from "@/components/common/PortalPageLoader";

const SettingsHub = dynamic(
  () =>
    import("@/components/settings/SettingsHub").then((m) => ({
      default: m.SettingsHub,
    })),
  { loading: () => <PortalPageLoader label="Loading settings…" />, ssr: false },
);

export default function SettingsPage() {
  return (
    <Suspense fallback={<PortalPageLoader label="Loading settings…" />}>
      <SettingsHub />
    </Suspense>
  );
}
