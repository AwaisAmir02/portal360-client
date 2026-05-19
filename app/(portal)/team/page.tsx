"use client";

import dynamic from "next/dynamic";
import { useMemo } from "react";

import { PortalPageLoader } from "@/components/common/PortalPageLoader";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";

const TeamManagementView = dynamic(
  () =>
    import("@/components/team/TeamManagementView").then((m) => ({
      default: m.TeamManagementView,
    })),
  { loading: () => <PortalPageLoader label="Loading team…" />, ssr: false },
);

export default function TeamPage() {
  const { data } = usePortalSession();
  const { role, isClientPortalUser } = useMemo(
    () => derivePortalLabels(data),
    [data],
  );
  const canManage = role === "USER" && !isClientPortalUser;

  return <TeamManagementView canManage={canManage} />;
}
