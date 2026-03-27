export type CrmTabId = "clients" | "leads" | "contacts";

export type ClientStatus = "active" | "inactive";
export type EntityType = "company" | "individual" | "trust" | "nonprofit";

export type CrmClient = {
  id: string;
  name: string;
  status: ClientStatus;
  type: EntityType;
  workspace: string;
  legalEntity: string;
  worksheets: number;
  email: string;
};

export type LeadStage = "new" | "contacted" | "qualified" | "proposal" | "negotiation";

export type CrmLead = {
  id: string;
  name: string;
  company: string;
  email: string;
  value: number;
  stage: LeadStage;
  owner: string;
};

export type CrmContact = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  position: string;
};

export type CrmOrganization = {
  id: string;
  name: string;
  subtitle: string;
  contacts: CrmContact[];
};

