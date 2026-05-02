export type CrmEntityStatusV2 = "ACTIVE" | "INACTIVE";

export type CrmEntityV2 = {
  id: string;
  entityName: string;
  tradingName?: string | null;
  entityType: "COMPANY" | "INDIVIDUAL" | "TRUST";
  trustSubType?: string | null;
  status: CrmEntityStatusV2;
  abn?: string | null;
  acn?: string | null;
  tfn?: string | null;
  ausKey?: string | null;
  notes?: string | null;
  hourlyRate?: unknown;
  clientAlert?: string | null;
  email?: string | null;
  phone?: string | null;
  /** Set when the entity was created from a synced Xero contact (Xero ContactID). */
  xeroContactId?: string | null;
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
    ausKey?: string;
    trustSubType?: "FAMILY_TRUST" | "UNIT_TRUST" | "DISCRETIONARY_TRUST" | "HYBRID_TRUST" | "BARE_TRUST" | "TESTAMENTARY_TRUST";
    notes?: string;
    hourlyRate?: number;
    clientAlert?: string;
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
    notes?: string;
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

/** Row from GET `/crm-activities-v2/timeline` (Prisma `CrmActivityV2`). */
/** PATCH `/crm-activities-v2/:id` — partial update. */
export type UpdateTimelinePayload = {
  status?: "OPEN" | "COMPLETED" | "CANCELED";
  title?: string;
  subject?: string;
  body?: string;
  notes?: string;
  content?: string;
  description?: string;
  dueDate?: string;
  happenedAt?: string;
  meetingDate?: string;
  metadata?: Record<string, unknown>;
};

export type CrmTimelineItem = {
  id: string;
  type: "TASK" | "MEETING" | "NOTE" | "EMAIL_LOG";
  title: string;
  content?: string | null;
  notes?: string | null;
  description?: string | null;
  subject?: string | null;
  body?: string | null;
  status?: "OPEN" | "COMPLETED" | "CANCELED";
  meetingDate?: string | null;
  dueDate?: string | null;
  happenedAt: string;
  metadata?: unknown;
};

/** GET `/api/crm-v2/entities/hierarchy` */
export type CrmHierarchyResponse = {
  ownerships: unknown[];
  tree: unknown[];
};

export type CreateCrmContactPayload = {
  firstName: string;
  lastName?: string;
  email?: string;
  phone?: string;
  role?: string;
  tfn?: string;
  din?: string;
  notes?: string;
  isPrimaryContact?: boolean;
  hasPortalAccess?: boolean;
  portalPassword?: string;
};

/** PATCH contact — all fields optional (matches Nest `UpdateCrmV2ContactDto`). */
export type UpdateCrmContactPayload = Partial<CreateCrmContactPayload>;
