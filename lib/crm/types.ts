export type CrmEntityStatusV2 = "ACTIVE" | "INACTIVE";

export type CrmEntityV2 = {
  id: string;
  entityName: string;
  tradingName?: string | null;
  entityType:
    | "COMPANY"
    | "INDIVIDUAL"
    | "TRUST"
    | "SOLE_TRADER"
    | "PARTNERSHIP"
    | "SUPERANNUATION_FUND"
    | "ASSOCIATION"
    | "GOVERNMENT_ENTITY"
    | "JOINT_VENTURE";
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
  parentEntityId?: string | null;
  /** Set when the entity was created from a synced Xero contact (Xero ContactID). */
  xeroContactId?: string | null;
  primaryEmail?: string | null;
  contacts?: CrmContactV2Row[];
};

/** Contact row returned on CRM entity list/detail from API. */
export type CrmContactV2Row = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role?: string | null;
  phone?: string | null;
  isPrimaryContact?: boolean;
};

/** Full contact record for editing (matches Nest `UpdateCrmV2ContactDto`). */
export type CrmContactV2 = CrmContactV2Row & {
  middleName?: string | null;
  preferredName?: string | null;
  title?: string | null;
  gender?: string | null;
  dateOfBirth?: string | null;
  placeOfBirth?: string | null;
  abn?: string | null;
  tfn?: string | null;
  taxResidencyStatus?: string | null;
  medicareLevyExemption?: string | null;
  helpHecsFlag?: boolean;
  emailSecondary?: string | null;
  phoneHome?: string | null;
  preferredContactMethod?: string | null;
  residentialStreet?: string | null;
  residentialSuburb?: string | null;
  residentialState?: string | null;
  residentialPostcode?: string | null;
  residentialCountry?: string | null;
  employmentStatus?: string | null;
  employerName?: string | null;
  occupation?: string | null;
  anzscoCode?: string | null;
  smsfMember?: boolean;
  apraFundName?: string | null;
  apraFundUsi?: string | null;
  memberAccountNumber?: string | null;
  idVerified?: boolean;
  verificationDate?: string | null;
  idDocumentType?: string | null;
  idDocumentNumber?: string | null;
  pepFlag?: boolean;
  riskRating?: string | null;
};

export type CrmEntityV2ListRow = CrmEntityV2 & {
  contacts?: CrmContactV2Row[];
};

export type AddClientWizardPayload = {
  entity: {
    entityName: string;
    tradingName?: string;
    entityType:
      | "Company"
      | "Individual"
      | "Trust"
      | "SoleTrader"
      | "Partnership"
      | "SuperannuationFund"
      | "Association"
      | "GovernmentEntity"
      | "JointVenture";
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
    // Australian accounting & compliance fields
    entitySubType?: string;
    gstRegistered?: boolean;
    gstEffectiveDate?: string;
    gstAccountingMethod?: string;
    paygWithholdingRegDate?: string;
    paygInstalmentRegistered?: boolean;
    paygInstalmentAmount?: number;
    fbtRegistered?: boolean;
    fbtYearEnd?: string;
    fuelTaxCreditsRegistered?: boolean;
    exciseRegistered?: boolean;
    tparIndustry?: boolean;
    div7aExposure?: boolean;
    taxReturnType?: string;
    lodgementDueDate?: string;
    taxAgentLodgementStatus?: string;
    taxYearEnd?: string;
    priorYearReturnStatus?: string;
    atoPaymentPlanActive?: boolean;
    atoPaymentPlanAmount?: number;
    atoPaymentPlanFrequency?: string;
    atoDebtFlag?: boolean;
    trusteeType?: string;
    trustDeedDate?: string;
    fteMade?: boolean;
    fteYearMade?: string;
    interposedEntityElection?: boolean;
    vestingDate?: string;
    registeredOfficeAddress?: string;
    principalPlaceOfBusiness?: string;
    companySecretary?: string;
    shareholderAgreementsFlag?: boolean;
    corporateTrusteeFlag?: boolean;
    smsfTrusteeStructure?: string;
    auditorName?: string;
    auditorRegNumber?: string;
    investmentStrategyDate?: string;
    pensionPhaseFlag?: boolean;
    tbaCapTrackingFlag?: boolean;
    smsfAnnualReturnDueDate?: string;
    partnershipAgreementDate?: string;
    clientSinceDate?: string;
    responsiblePartnerId?: string;
    responsibleManagerId?: string;
    billingContactId?: string;
    feeArrangement?: string;
    riskRating?: string;
    sourceOfFundsDate?: string;
    kycVerifiedDate?: string;
    kycMethod?: string;
    countryOfTaxResidence?: string;
    doubleTaxTreatyFlag?: boolean;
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
  entities: CrmEntityV2[];
  ownerships: Array<{
    entityId: string;
    ownerEntityId?: string | null;
    ownerContactId?: string | null;
    percentage?: string | number | null;
  }>;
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
export type UpdateCrmContactPayload = Partial<CreateCrmContactPayload> & {
  /** Link to this entity id, or `null` to move row to directory-only. */
  entityId?: string | null;
};
