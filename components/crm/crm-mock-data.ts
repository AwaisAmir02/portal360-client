import type { CrmClient, CrmLead, CrmOrganization, LeadStage } from "@/components/crm/crm-types";

export const crmClients: CrmClient[] = [
  { id: "c1", name: "Test user", status: "active", type: "company", workspace: "Created", legalEntity: "Test user", worksheets: 0, email: "user151@yopmail.com" },
  { id: "c2", name: "Donna Richardson", status: "active", type: "company", workspace: "Created", legalEntity: "Tatum Burks", worksheets: 0, email: "jehalluwr123@yopmail.com" },
  { id: "c3", name: "Hidayat samik", status: "active", type: "company", workspace: "Created", legalEntity: "Hidayat samik", worksheets: 1, email: "hidayat@minute8digital.in" },
  { id: "c4", name: "Fiona Matin", status: "active", type: "company", workspace: "Created", legalEntity: "Kevin Kelley", worksheets: 0, email: "lisaopoulw@mailinator.com" },
  { id: "c5", name: "Randall Grines", status: "active", type: "individual", workspace: "Disabled", legalEntity: "Aileen Hampton", worksheets: 0, email: "duczdyk@mailinator.com" },
  { id: "c6", name: "Keiko Prince", status: "active", type: "company", workspace: "Disabled", legalEntity: "Gillian Harvey", worksheets: 0, email: "wusiryx@mailinator.com" },
  { id: "c7", name: "Ebony Dunn", status: "active", type: "company", workspace: "Created", legalEntity: "Alisa Barrett", worksheets: 0, email: "geoufgh@mailinator.com" },
  { id: "c8", name: "Carl Merritt", status: "active", type: "company", workspace: "Created", legalEntity: "Olivia Adkins", worksheets: 0, email: "wyfufux@gmailinator.com" },
];

export const crmLeads = [
  { id: "l1", name: "Amna Tariq", company: "QBuild", email: "amna@qbuild.com", value: 5000, stage: "new", owner: "You" },
  { id: "l2", name: "Hamza Ali", company: "Ledger Flow", email: "hamza@ledgerflow.io", value: 12000, stage: "contacted", owner: "Sana" },
  { id: "l3", name: "Mark Roy", company: "Alpine Works", email: "mark@alpine.io", value: 22000, stage: "qualified", owner: "You" },
  { id: "l4", name: "Adeel Khan", company: "Frost Labs", email: "adeel@frostlabs.com", value: 18000, stage: "proposal", owner: "Umer" },
  { id: "l5", name: "Sana Noor", company: "Terrace Hub", email: "sana@terracehub.co", value: 30000, stage: "negotiation", owner: "You" },
] as const satisfies readonly {
  id: string;
  name: string;
  company: string;
  email: string;
  value: number;
  stage: LeadStage;
  owner: string;
}[];

export const crmOrganizations: CrmOrganization[] = [
  {
    id: "o1",
    name: "Aileen Hampton",
    subtitle: "Qui voluptatem volupt",
    contacts: [
      { id: "ct1", firstName: "Beatae", lastName: "Velou", email: "directory@mailinator.com", phone: "000-111-222", position: "Director" },
      { id: "ct2", firstName: "Voluptatem", lastName: "Solut", email: "individual@mailinator.com", phone: "000-777-123", position: "Operations" },
    ],
  },
  {
    id: "o2",
    name: "Alexandra Rivers",
    subtitle: "Sapiente non molesti",
    contacts: [{ id: "ct3", firstName: "Ipsa", lastName: "Cumque", email: "ipsa@mailinator.com", phone: "000-212-125", position: "Finance" }],
  },
];

