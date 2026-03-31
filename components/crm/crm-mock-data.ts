import type { CrmClient, CrmLead, CrmOrganization, LeadStage } from "@/components/crm/crm-types";

/** Legacy placeholder file — CRM UIs should load from API hooks. Keep empty so no demo rows ship. */
export const crmClients: CrmClient[] = [];

export const crmLeads = [] as const satisfies readonly {
  id: string;
  name: string;
  company: string;
  email: string;
  value: number;
  stage: LeadStage;
  owner: string;
}[];

export const crmOrganizations: CrmOrganization[] = [];
