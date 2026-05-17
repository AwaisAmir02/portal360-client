/** Marketing site CTAs — keep in sync across header, hero, and sections. */
export const marketingRoutes = {
  signIn: "/sign-in",
  getStarted: "/get-started",
  pricing: "/#pricing",
  faq: "/#faq",
  contact: "/#contact",
  contactPage: "/contact",
  privacyPolicy: "/privacy-policy",
  help: "/help",
  security: "/security",
  solutions: {
    hub: "/solutions",
    accountants: "/solutions/accountants",
    bookkeepers: "/solutions/bookkeepers",
    fractionalCfos: "/solutions/fractional-cfos",
    advisoryFirms: "/solutions/advisory-firms",
  },
  features: {
    hub: "/features",
    crm: "/features/crm-client-onboarding",
    communication: "/features/communication-centre",
    productivity: "/features/productivity-centre",
    entity: "/features/entity-file-management",
    esignatures: "/features/client-approvals-esignatures",
  },
} as const;
