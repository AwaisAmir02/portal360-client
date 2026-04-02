export type CrmEntityStatusV2 = "ACTIVE" | "INACTIVE";

export type CrmEntityV2 = {
  id: string;
  entityName: string;
  tradingName?: string | null;
  entityType: "COMPANY" | "INDIVIDUAL" | "TRUST";
  status: CrmEntityStatusV2;
  abn?: string | null;
  acn?: string | null;
  email?: string | null;
  phone?: string | null;
};

/** Contact row returned on CRM entity list/detail from API. */
export type CrmContactV2Row = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role?: string | null;
  isPrimaryContact?: boolean;
};

export type CrmEntityV2ListRow = CrmEntityV2 & {
  contacts?: CrmContactV2Row[];
};

export type AddClientWizardPayload = {
  entity: {
    entityName: string;
    tradingName?: string;
    entityType: "Company" | "Individual" | "Trust";
    companyCategory: string;
    email: string;
    phone?: string;
    currency?: string;
    description?: string;
    status?: "Active" | "Inactive";
    abn?: string;
    acn?: string;
    tfn?: string;
    payg?: string;
    incorporationDate?: string;
    shareClass?: string;
    totalShares?: number;
    paidUpValue?: number;
    street?: string;
    suburb?: string;
    state?: string;
    postcode?: string;
    country?: string;
    financialYearStart?: string;
    financialYearEnd?: string;
    financialYearType?: string;
    bankName?: string;
    accountName?: string;
    bsb?: string;
    accountNumber?: string;
    basEnabled?: boolean;
    basRegistrationDate?: string;
    basFrequency?: "Monthly" | "Quarterly" | "Yearly";
    asicRegistrationDate?: string;
    asicLastRenewalDate?: string;
    asicNextRenewalDate?: string;
    payrollEnabled?: boolean;
    payrollState?: string;
    payrollNumber?: string;
    workcoverEnabled?: boolean;
    workcoverState?: string;
    workcoverPolicyNumber?: string;
    parentEntityId?: string;
  };
  contacts: Array<{
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    role: "Director" | "Shareholder" | "Employee" | "Accountant" | "Other";
    tfn?: string;
    din?: string;
    isPrimaryContact?: boolean;
    hasPortalAccess?: boolean;
    portalPassword?: string;
  }>;
  ownerships: Array<{
    ownerType: "CONTACT" | "ENTITY";
    ownerId: string;
    ownershipPercentage?: number;
    shares?: number;
    shareClass?: string;
  }>;
};

/** PATCH body for `/crm-v2/entities/:id` — same field surface as wizard entity. */
export type CrmEntityUpdatePayload = AddClientWizardPayload["entity"];

export type CrmTimelineItem = {
  id: string;
  type: "TASK" | "MEETING" | "NOTE" | "EMAIL_LOG";
  title: string;
  content?: string | null;
  happenedAt: string;
};

export type CreateCrmV2ContactPayload = {
  firstName: string;
  lastName?: string;
  email?: string;
  phone?: string;
  role?: string;
  tfn?: string;
  din?: string;
  isPrimaryContact?: boolean;
  hasPortalAccess?: boolean;
  portalPassword?: string;
};
