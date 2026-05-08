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

export type AddEntityWizardPayload = {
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
export type CrmEntityUpdatePayload = AddEntityWizardPayload["entity"];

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

/** GET `/crm-v2/entities/hierarchy` */
export type CrmV2HierarchyResponse = {
  ownerships: unknown[];
  tree: unknown[];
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

// types.ts

export enum EmailRuleField {
  FROM = 'FROM',
  TO = 'TO',
  CC = 'CC',
  BCC = 'BCC',
  SUBJECT = 'SUBJECT',
  BODY = 'BODY',
  FROM_DOMAIN = 'FROM_DOMAIN',
  RECIPIENT_COUNT = 'RECIPIENT_COUNT',
  HAS_ATTACHMENTS = 'HAS_ATTACHMENTS',
  SENDER_IN_CONTACTS = 'SENDER_IN_CONTACTS',
}

export enum EmailRuleOperator {
  EQUALS = 'EQUALS',
  CONTAINS = 'CONTAINS',
  NOT_CONTAINS = 'NOT_CONTAINS',
  STARTS_WITH = 'STARTS_WITH',
  ENDS_WITH = 'ENDS_WITH',
  MATCHES_REGEX = 'MATCHES_REGEX',
  GREATER_THAN = 'GREATER_THAN',
  LESS_THAN = 'LESS_THAN',
}

export enum EmailRuleActionType {
  TAG = 'TAG',
  MOVE_TO_FOLDER = 'MOVE_TO_FOLDER',
  MARK_AS_READ = 'MARK_AS_READ',
  MARK_AS_UNREAD = 'MARK_AS_UNREAD',
  STAR = 'STAR',
  FLAG = 'FLAG',
  ASSIGN_TO_USER = 'ASSIGN_TO_USER',
  DELETE = 'DELETE',
  SKIP_INBOX = 'SKIP_INBOX',
  AUTO_REPLY = 'AUTO_REPLY',
  FORWARD_TO = 'FORWARD_TO',
  CREATE_TASK = 'CREATE_TASK',
  LINK_TO_CRM = 'LINK_TO_CRM',
  APPLY_LABEL = 'APPLY_LABEL',
}

export interface EmailRuleCondition {
  field: EmailRuleField;
  operator: EmailRuleOperator;
  value: string;
}

export interface EmailRuleAction {
  type: EmailRuleActionType;
  value: string;
}

export interface EmailRule {
  id: string;
  clientId: string;
  name: string;
  description?: string;
  isActive: boolean;
  priority: number;
  stopIfMatch: boolean;
  conditions: EmailRuleCondition[];
  actions: EmailRuleAction[];
  createdAt: string;
  updatedAt: string;
}

// --- DTOs for Mutations ---

export interface CreateEmailRuleDto {
  name: string;
  description?: string;
  priority?: number;
  stopIfMatch?: boolean;
  conditions: EmailRuleCondition[];
  actions: EmailRuleAction[];
}

export interface UpdateEmailRuleDto extends Partial<CreateEmailRuleDto> {
  isActive?: boolean;
}

export interface TestEmailRuleDto {
  sampleEmail: {
    from: string;
    to: string;
    subject: string;
    body: string;
    [key: string]: any;
  };
}

/** PATCH contact — all fields optional (matches Nest `UpdateCrmV2ContactDto`). */
export type UpdateCrmV2ContactPayload = Partial<CreateCrmV2ContactPayload>;
