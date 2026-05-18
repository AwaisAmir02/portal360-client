"use client";

import dynamic from "next/dynamic";
import { PortalPageLoader } from "@/components/common/PortalPageLoader";

const NotificationsCenterView = dynamic(
  () =>
    import("@/components/notifications/NotificationsCenterView").then((m) => ({
      default: m.NotificationsCenterView,
    })),
  { loading: () => <PortalPageLoader label="Loading notifications…" />, ssr: false },
);

export default function NotificationsPage() {
  return <NotificationsCenterView />;
}
