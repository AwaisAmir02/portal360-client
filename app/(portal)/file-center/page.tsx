"use client";

import dynamic from "next/dynamic";
import { PortalPageLoader } from "@/components/common/PortalPageLoader";

const UserFileCenterView = dynamic(
  () =>
    import("@/components/file-center/UserFileCenterView").then((m) => ({
      default: m.UserFileCenterView,
    })),
  { loading: () => <PortalPageLoader label="Loading file centre…" />, ssr: false },
);

export default function FileCenterPage() {
  return <UserFileCenterView canEditCompany />;
}
