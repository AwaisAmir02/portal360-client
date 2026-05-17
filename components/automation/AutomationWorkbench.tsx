"use client";

import * as React from "react";

import type { WorkflowAutomation } from "@/hooks/use-workflow-automation";
import { AutomationDashboard } from "./AutomationDashboard";
import { AutomationDetail } from "./AutomationDetail";
import { ConnectionTestPanel } from "./ConnectionTestPanel";
import { ManualAutomationBuilder } from "./ManualAutomationBuilder";
import { PromptAutomationBuilder } from "./PromptAutomationBuilder";

type View =
  | "dashboard"
  | "prompt"
  | "manual"
  | "detail"
  | "logs"
  | "connection-test";

type NavState = {
  view: View;
  workflowId?: string;
};

export type AutomationWorkbenchProps = {
  /** When embedded (e.g. Task Management), pre-fill create_task actions with this worksheet name. */
  preferredWorksheetName?: string;
};

export function AutomationWorkbench({ preferredWorksheetName }: AutomationWorkbenchProps = {}) {
  const [nav, setNav] = React.useState<NavState>({ view: "dashboard" });

  function navigate(view: View, workflowId?: string) {
    setNav({ view, workflowId });
  }

  function handleCreated(workflow: WorkflowAutomation) {
    navigate("detail", workflow.id);
  }

  return (
    <div className="automation-shell flex h-full min-h-0 w-full flex-col overflow-hidden border border-border/70 bg-[#f6f7fb] shadow-sm dark:border-white/[0.08] dark:bg-[#0b0f14]">
      {nav.view === "dashboard" && (
        <AutomationDashboard onNavigate={navigate} />
      )}

      {nav.view === "prompt" && (
        <PromptAutomationBuilder
          onBack={() => navigate("dashboard")}
          onCreated={handleCreated}
          defaultWorksheetName={preferredWorksheetName}
        />
      )}

      {nav.view === "manual" && (
        <ManualAutomationBuilder
          onBack={() => navigate("dashboard")}
          onCreated={handleCreated}
          defaultWorksheetName={preferredWorksheetName}
        />
      )}

      {nav.view === "detail" && nav.workflowId && (
        <AutomationDetail
          workflowId={nav.workflowId}
          onBack={() => navigate("dashboard")}
          onArchived={() => navigate("dashboard")}
        />
      )}

      {nav.view === "connection-test" && (
        <ConnectionTestPanel onBack={() => navigate("dashboard")} />
      )}
    </div>
  );
}
