/** Stored in CrmLead.extendedProfile (JSON). Versioned for migrations. */
export type EntityCustomField = { id: string; label: string; value: string };

export type EntityShareClassRow = {
  shareClass: string;
  totalShares: string;
  paidUpValue: string;
};

export type EntityExtendedProfileV1 = {
  version: 1;
  /** Optional multi-entity UI state (future); primary data in `basic`. */
  entitySlots?: { id: string; label: string; isPrimary: boolean }[];
  customFields: EntityCustomField[];
  basic: {
    entityName: string;
    tradingName: string;
    entityType: string;
    companyCategory: string;
    email: string;
    phone: string;
    currency: string;
    description: string;
  };
  businessNumbers: {
    abn: string;
    acn: string;
    tfn: string;
    payg: string;
  };
  companyDetails: {
    incorporationDate: string;
    shareClasses: EntityShareClassRow[];
  };
  registeredAddress: {
    street: string;
    suburb: string;
    state: string;
    postcode: string;
    country: string;
  };
  financialYear: {
    start: string;
    end: string;
    type: string;
  };
  bank: {
    bankName: string;
    accountName: string;
    bsb: string;
    accountNumber: string;
  };
  registrations: {
    bas: boolean;
    asic: {
      registrationDate: string;
      lastRenewal: string;
      nextRenewal: string;
    };
    payrollTax: boolean;
    workCover: boolean;
  };
  contacts: {
    primaryName: string;
    primaryEmail: string;
    primaryPhone: string;
    billingEmail: string;
  };
  ownership: {
    notes: string;
  };
};

export function createEmptyEntityProfile(): EntityExtendedProfileV1 {
  return {
    version: 1,
    entitySlots: [{ id: "1", label: "Entity 1", isPrimary: true }],
    customFields: [],
    basic: {
      entityName: "",
      tradingName: "",
      entityType: "Company",
      companyCategory: "Pty Ltd (Proprietary Limited)",
      email: "",
      phone: "",
      currency: "AUD",
      description: "",
    },
    businessNumbers: { abn: "", acn: "", tfn: "", payg: "" },
    companyDetails: {
      incorporationDate: "",
      shareClasses: [{ shareClass: "Ordinary", totalShares: "", paidUpValue: "" }],
    },
    registeredAddress: {
      street: "",
      suburb: "",
      state: "",
      postcode: "",
      country: "Australia",
    },
    financialYear: {
      start: "",
      end: "",
      type: "Standard (1 Jul – 30 Jun)",
    },
    bank: {
      bankName: "",
      accountName: "",
      bsb: "",
      accountNumber: "",
    },
    registrations: {
      bas: false,
      asic: { registrationDate: "", lastRenewal: "", nextRenewal: "" },
      payrollTax: false,
      workCover: false,
    },
    contacts: {
      primaryName: "",
      primaryEmail: "",
      primaryPhone: "",
      billingEmail: "",
    },
    ownership: { notes: "" },
  };
}
