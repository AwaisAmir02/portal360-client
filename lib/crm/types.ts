export type CrmEntityStatusV2 = "ACTIVE" | "INACTIVE";

export type CrmEntityV2 = {
  id: string;
  entityName: string;
  tradingName?: string | null;
  imageUrl?: string | null;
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
  // Identity
  middleName?: string | null;
  preferredName?: string | null;
  formerName?: string | null;
  title?: string | null;
  suffix?: string | null;
  gender?: string | null;
  dateOfBirth?: string | null;
  placeOfBirth?: string | null;
  deceasedFlag?: boolean;
  dateOfDeath?: string | null;
  // Tax & Govt
  tfn?: string | null;
  din?: string | null;
  abn?: string | null;
  taxResidencyStatus?: string | null;
  countryOfTaxResidency?: string | null;
  foreignTaxIdNumber?: string | null;
  medicareLevyExemption?: string | null;
  medicareLevyExemptionReason?: string | null;
  helpHecsFlag?: boolean;
  financialSupplementDebt?: boolean;
  // Contact
  emailSecondary?: string | null;
  phoneHome?: string | null;
  phoneWork?: string | null;
  preferredContactMethod?: string | null;
  preferredContactTime?: string | null;
  doNotContact?: boolean;
  doNotContactReason?: string | null;
  // Address
  residentialStreet?: string | null;
  residentialSuburb?: string | null;
  residentialState?: string | null;
  residentialPostcode?: string | null;
  residentialCountry?: string | null;
  addressValidFrom?: string | null;
  postalStreet?: string | null;
  postalSuburb?: string | null;
  postalState?: string | null;
  postalPostcode?: string | null;
  postalCountry?: string | null;
  overseasAddress?: string | null;
  // Family
  spouseContactId?: string | null;
  relationshipType?: string | null;
  relationshipFromDate?: string | null;
  relationshipToDate?: string | null;
  // Employment
  employmentStatus?: string | null;
  employerName?: string | null;
  employerAbn?: string | null;
  occupation?: string | null;
  anzscoCode?: string | null;
  industry?: string | null;
  salarySacrifice?: boolean;
  closelyHeldEmployee?: boolean;
  // Superannuation
  smsfMember?: boolean;
  linkedSmsfEntityId?: string | null;
  apraFundName?: string | null;
  apraFundUsi?: string | null;
  memberAccountNumber?: string | null;
  transferBalanceCapStatus?: string | null;
  pensionPhase?: boolean;
  deathBenefitNomination?: string | null;
  // Residency / Visa
  citizenship?: string | null;
  countryOfBirth?: string | null;
  australianResidentForTax?: boolean;
  visaType?: string | null;
  visaSubclass?: string | null;
  visaExpiryDate?: string | null;
  workingHolidayMaker?: boolean;
  // KYC / AML
  idVerified?: boolean;
  verificationDate?: string | null;
  verificationMethod?: string | null;
  idDocumentType?: string | null;
  idDocumentNumber?: string | null;
  idDocumentExpiry?: string | null;
  idIssuingCountryState?: string | null;
  pepFlag?: boolean;
  sanctionsCheck?: boolean;
  sanctionsCheckDate?: string | null;
  sourceOfWealth?: string | null;
  riskRating?: string | null;
  riskRatingReviewDate?: string | null;
  // Engagement
  engagementLetterSigned?: boolean;
  engagementLetterDate?: string | null;
  privacyConsentGiven?: boolean;
  privacyConsentDate?: string | null;
  marketingOptIn?: boolean;
  preferredLanguage?: string | null;
  interpreterRequired?: boolean;
  // Practice Management
  contactStatus?: string | null;
  contactSource?: string | null;
  referredBy?: string | null;
  assignedStaffId?: string | null;
  internalNotes?: string | null;
  sensitivityFlag?: boolean;
  hasPortalAccess?: boolean;
  notes?: string | null;
};

export type CrmEntityV2ListRow = CrmEntityV2 & {
  contacts?: CrmContactV2Row[];
  updatedAt?: string;
};

export type CrmClientRecordV2Row = {
  id: string;
  clientNumber?: string | null;
  clientName: string;
  clientType: string;
  clientStatus: string;
  clientSinceDate?: string | null;
  primaryEntityId?: string | null;
  primaryContactId?: string | null;
  profile?: Record<string, unknown> | null;
  updatedAt?: string;
  entityLinks?: Array<{
    entity: {
      id: string;
      entityName: string;
      entityType?: string | null;
      status?: string | null;
      parentEntityId?: string | null;
    };
  }>;
  contactLinks?: Array<{ 
    contact: { id: string; firstName?: string | null; lastName?: string | null; email?: string | null; phone?: string | null };
    allowedEntityIds?: string[];
  }>;
};

export type CreateCrmClientRecordPayload = {
  /** Public invite: server creates directory contact when primaryContactId is absent. */
  invitePrimaryContact?: {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
  };
  identity: {
    clientNumber?: string;
    clientName: string;
    /** Configurable in CRM settings (hub preferences). */
    clientType: string;
    clientStatus?: "Active" | "Inactive" | "On Hold" | "Ceased" | "Archived";
    clientSinceDate?: string;
    /** Configurable in CRM settings (hub preferences). */
    clientTier?: string;
    industry?: string;
    tags?: string[];
    imageUrl?: string;
  };
  relationships?: {
    primaryContactId?: string;
    secondaryContactId?: string;
    primaryEntityId?: string;
  };
  comms?: {
    preferredChannel?: "Email" | "Phone" | "Post" | "Portal";
    correspondenceName?: string;
    correspondenceAddress?: string;
    newsletterOptIn?: boolean;
    doNotMarket?: boolean;
    languagePreference?: string;
    specialCommunicationNotes?: string;
  };
  aml?: {
    kycStatus?: "Not Started" | "In Progress" | "Verified" | "Needs Review" | "Failed";
    kycLastVerifiedDate?: string;
    kycNextReviewDue?: string;
    amlRiskRating?: "Low" | "Medium" | "High";
    amlRiskRatingDate?: string;
    amlNotes?: string;
  };
  internal?: {
    clientRiskRating?: string;
    riskNotes?: string;
    sensitiveClientFlag?: boolean;
    sensitivityReason?: string;
    partnerSignOffRequired?: boolean;
    internalNotes?: string;
  };
  customFieldValues?: Array<{
    fieldId: string;
    valueString?: string;
    valueNumber?: number;
    valueBoolean?: boolean;
  }>;
};

export type AddEntityWizardPayload = {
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
    imageUrl?: string;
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
    customFieldValues?: Array<{
      fieldId: string;
      valueString?: string;
      valueNumber?: number;
      valueBoolean?: boolean;
    }>;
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
export type CrmEntityUpdatePayload = AddEntityWizardPayload["entity"];

/**
 * Back-compat: some branches referenced this payload as `AddClientWizardPayload`
 * (same shape as `AddEntityWizardPayload`).
 */
export type AddClientWizardPayload = AddEntityWizardPayload;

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
export type CrmHierarchyEngagementRow = {
  id: string;
  entityId: string | null;
  status: string;
  packageId: string | null;
  package: { id: string; name: string } | null;
  lines: Array<{
    customServiceName: string | null;
    catalogueItem: { name: string } | null;
  }>;
};

export type CrmHierarchyResponse = {
  entities: CrmEntityV2[];
  ownerships: Array<{
    entityId: string;
    ownerEntityId?: string | null;
    ownerContactId?: string | null;
    percentage?: string | number | null;
  }>;
  tree: unknown[];
  /** Service engagements linked to CRM entities (package / catalogue lines). */
  engagements?: CrmHierarchyEngagementRow[];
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
  imageUrl?: string;
  title?: string;
  contactStatus?: string;
  customFieldValues?: Array<{
    fieldId: string;
    valueString?: string;
    valueNumber?: number;
    valueBoolean?: boolean;
  }>;
};

/** PATCH contact — all fields optional (matches Nest `UpdateCrmV2ContactDto`). */
export type UpdateCrmContactPayload = Partial<CreateCrmContactPayload> & {
  /** Link to this entity id, or `null` to move row to directory-only. */
  entityId?: string | null;
};
