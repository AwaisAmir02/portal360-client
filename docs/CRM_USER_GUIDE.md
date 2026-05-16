# Portal360 CRM — User Guide (استعمال کی رہنمائی)

یہ گائیڈ **firm staff** (USER / ADMIN roles) کے لیے ہے جو Portal360 میں clients, leads, aur practice data manage karte hain. **Client portal users** ko poora CRM hub nahi milta — woh sirf apni linked entities dekh sakte hain.

---

## Table of contents

1. [CRM kya hai aur kahan hai](#1-crm-kya-hai-aur-kahan-hai)
2. [CRM structure samajhna](#2-crm-structure-samajhna)
3. [Overview dashboard](#3-overview-dashboard)
4. [Leads (sales pipeline)](#4-leads-sales-pipeline)
5. [Clients (client records)](#5-clients-client-records)
6. [Entities (legal entities)](#6-entities-legal-entities)
7. [Contacts](#7-contacts)
8. [Services & engagements](#8-services--engagements)
9. [CRM Settings](#9-crm-settings)
10. [Import & export](#10-import--export)
11. [Invites (client onboarding)](#11-invites-client-onboarding)
12. [Integrations](#12-integrations)
13. [Permissions & security](#13-permissions--security)
14. [Common workflows (step-by-step)](#14-common-workflows-step-by-step)
15. [Tips & troubleshooting](#15-tips--troubleshooting)

---

## 1. CRM kya hai aur kahan hai

**CRM Hub** sidebar ya navigation se **`/crm`** par open hota hai. Main sections:

| Section | URL | Kaam |
|---------|-----|------|
| **Overview** | `/crm` | Dashboard — leads aur clients ki summary |
| **Clients** | `/crm/clients` | Client records (household / client groups) |
| **Entities** | `/crm/entities` | Companies, trusts, SMSF, individuals, etc. |
| **Contacts** | `/crm/contacts` | People directory aur entity-linked contacts |
| **Leads** | `/crm/leads` | Sales pipeline (Kanban / list) |
| **Services** | `/crm/services` | Service catalogue aur engagements (staff only) |
| **Settings** | `/crm/settings` | Custom fields, pipeline labels, field protection (staff only) |

**Search bar** CRM hub ke top par sab sections mein entities, contacts, leads, aur client records dhoondhne ke liye hai.

> **Note:** Purana URL `/crm-v2` ab `/crm` par redirect hota hai.

---

## 2. CRM structure samajhna

Portal360 CRM mein yeh hierarchy follow hoti hai:

```
Lead (pipeline)  →  [Convert to Client]  →  Client Record
                                              ↓
                                    Entities + Contacts
```

| Term | Urdu / simple meaning |
|------|------------------------|
| **Lead** | Abhi client nahi — sales pipeline mein prospect |
| **Client Record** | Ek client group / household — iske neeche entities aur contacts link hote hain |
| **Entity** | Legal structure: Company, Trust, SMSF, Individual, etc. |
| **Contact** | Insaan — director, shareholder, employee, ya firm directory contact |
| **Engagement** | Koi specific service job lead ya entity se linked |

**Important:** System mein alag “Deal” ya “Opportunity” module nahi — pipeline **Leads** par hi chalti hai (`pipeline value`, `win probability`, stages).

---

## 3. Overview dashboard

**Overview** tab par aapko leads aur clients dono ki high-level picture milti hai.

### Leads widgets (examples)
- Stale contacts — jin se bahut din se contact nahi hua
- Follow-up today — aaj follow-up due
- Weighted pipeline — probability ke sath pipeline value
- Close this week — is hafte close hone wale leads
- Charts: lead source, stage bars, pipeline value, service matrix

### Clients widgets (examples)
- Total clients, entities, contacts, portal users
- Billing summaries (jab accounting sync ho)
- AML / lodgement / partial profile tables

**Customize:** Widgets show/hide aur order change kar sakte hain — preferences browser mein save hoti hain.

---

## 4. Leads (sales pipeline)

**URL:** `/crm/leads`

### Lead stages (default order)

| Status | Label (UI) |
|--------|------------|
| `NEW` | New |
| `CONTACTED` | Contacted |
| `QUALIFIED` | Qualified |
| `PROPOSAL` | Proposal |
| `NEGOTIATION` | Negotiation |
| `CLOSED_WON` | Closed — Won |
| `CLOSED_LOST` | Closed — Lost |

Stages **Settings → Hub preferences** se rename ya reorder ho sakti hain.

### Views
- **List** — table view, filters, columns toggle
- **Kanban** — drag-and-drop columns mein leads move karein
- **Grid** — card layout

### Naya lead banana
1. **Leads** section kholo
2. **+ Add Lead** (ya similar button) par click karo
3. Fill karo:
   - **Title** (required — lead ka naam)
   - Contact: first name, last name, email, phone
   - Company name, industry
   - **Source** (Referral, Website, Walk-in, etc.)
   - Estimated fee, win probability, expected close date
   - Next follow-up, notes
4. **Save** — lead default stage **New** par create hoga

### Lead detail (modal)
Kisi lead par click karke detail modal khulta hai — tabs mein:

- **Overview** — status, contact, company, source
- **Qualification** — revenue, employees, current accountant, services requested
- **Due diligence** — AML / DD status
- **Financial** — pipeline value, win probability, expected close
- **Notes & activity** — notes aur meetings (lead profile mein save)
- **Settings** — tags, assignment, etc.

### Lead move karna (stage change)
- **Kanban:** card ko doosri column mein drag karo
- **Detail modal:** Status dropdown se change karo
- **List:** row edit se status update

### Lead convert karna (client banana)
Jab lead **Closed — Won** ho:

1. Lead detail modal kholo
2. **Convert to Client** button dabao
3. System **Client Record** banata hai (lead ke contact details se)
4. Lead par “✓ Converted to client” dikhega — dobara convert nahi hoga (idempotent)

> Conversion ke baad entities manually **Add Entity** wizard se link karni pad sakti hain.

### Lead sources (dropdown options)
Email Campaign, Marketing Campaign, Trade Show, Networking, Referral, Website, Google, Social media, Walk-in, Cold call, Existing client, Other

---

## 5. Clients (client records)

**URL:** `/crm/clients`

**Client Record** = aapke practice ka ek “client group” — ek parivaar, business group, ya single client jiske neeche multiple legal entities ho sakti hain.

### Client list
- Har row ek client record hai — name, type, status, linked entities/contacts count
- Search aur filters se list narrow karo

### Naya client banana — **Add Client**
1. **Clients** tab → **Add Client**
2. **Client Record Wizard** complete karo:
   - Client name, type, tier (settings se configured)
   - Primary / secondary contact
   - Optional: entities link karo
3. Save — client record create ho jata hai

### Existing client edit karna
- Client row par click → detail / **Edit client record**
- Entities aur contacts link / unlink kar sakte ho
- Profile fields (custom fields agar configured hon)

### Entity link karna (client ke saath)
Agar entities pehle se maujood hain lekin kisi client se link nahi:
1. Client record kholo
2. **Link entity** option use karo, ya
3. **Entities** tab se entity ko client record se associate karo

> Agar sirf entities hain aur client record nahi, system message dikhata hai: *“Legal entities exist, but no client record yet — use Add Client.”*

---

## 6. Entities (legal entities)

**URL:** `/crm/entities`  
Detail: `/crm/entities?entity=<entity-id>`

### Entity types (examples)
Company (Pty Ltd), Individual, Sole Trader, Partnership, Trust (Family/Unit/Discretionary), SMSF, Association, etc.

### Entity list
- Table ya card view
- Filter: client record (`?client=`), search
- **Add Entity** — nayi legal entity

### Add Entity Wizard
Comprehensive wizard jo ek saath create kar sakta hai:
- Entity registration (ABN, ACN, addresses)
- Contacts (directors, shareholders)
- Ownership structure (percentages)
- Optional: client record se link
- **ABN Lookup** — Australian Business Register se details auto-fill

### Entity detail workspace
Entity par click karne par full workspace:
- **Profile** — registration, GST, BAS, payroll, ASIC, trust/SMSF specific fields
- **Contacts** — entity se linked log
- **Ownership** — shareholding structure
- **Activities** — tasks, meetings, notes, email logs (timeline)
- **Communications** — files / folders
- **Billing** — Xero synced invoices summary (agar connected)
- **Verifime** — KYC / identity verification (agar enabled)
- **Portal access** — contacts ko client portal access

### Accounting se entity import
Synced contacts se entity bana sakte ho:
- Xero synced contact
- MYOB synced customer
- QuickBooks synced contact

---

## 7. Contacts

**URL:** `/crm/contacts`  
Leads-related legacy contacts: `/crm/leads/contacts`

### Contact scopes (staff)
| Scope | Meaning |
|-------|---------|
| **All** | Saare contacts |
| **On entities** | Sirf kisi entity se linked |
| **Directory** | Firm-wide directory (entity se independent) |

### Contact roles
Director, Shareholder, Employee, Accountant, Other

### Naya contact
- **Add Contact** — entity-specific ya directory-only
- Fields: name, email, phone, role, TFN/DIN (masked), addresses, employment, KYC fields

### Bulk actions (table view)
Multiple contacts select karke role change ya bulk operations (staff).

### Portal access
Contact ko **portal access** de sakte ho — client apna portal login use karega.  
**Sync portal login** — contact se user account recreate/update.

### Protected fields
TFN, account numbers waghera **masked** dikhte hain — reveal ke liye permission + audit trail (Settings → Field protection).

---

## 8. Services & engagements

**URL:** `/crm/services` (sirf **USER / ADMIN**)

### Service catalogue
- **Items** — individual services (e.g. Tax Return, BAS, Bookkeeping)
- **Packages** — bundled services

### Engagements
Ek **engagement** = client/lead par booked work:
- Lead ya entity se link
- Line items catalogue se
- Status tracking practice workflow ke liye

Leads detail modal mein bhi services list hoti hai (Tax Return, BAS, SMSF Admin, etc.).

---

## 9. CRM Settings

**URL:** `/crm/settings` (staff only)  
Alternate: main **Settings** app → CRM tab

### Hub preferences
- **Lead stage order** — Kanban columns ki sequence
- **Lead stage labels** — column names customize (e.g. “Discovery” instead of “Contacted”)
- **Dashboard widgets** — overview layout

### Custom fields
Extra fields create karo in par:
- Entity
- Contact
- Lead
- Client Record

Types: text, number, date, dropdown, etc. (configured types ke mutabiq)

### Client tiers & types
Add Client forms mein use hone wale tiers/types yahan manage hote hain.

### Saved filters
Bar-bar use hone wale filters save karo (entities/contacts lists ke liye).

### Field protection
- Sensitive fields policy set karo
- Reveal actions audit log mein record hote hain

---

## 10. Import & export

### CSV Import
CRM hub se ya **`/import`** page se:

| Import type | File content |
|-------------|--------------|
| `crm_leads` | Pipeline leads |
| `crm_entities` | Legal entities |
| `crm_contacts` | Contacts |

Steps:
1. **Import** button → type select
2. CSV template format follow karo
3. Upload → mapping confirm → import run

### Export
Entities / contacts tables par **Download** (jab available ho) se CSV export.

---

## 11. Invites (client onboarding)

Staff client ya entity data **khud enter** karne ke bajaye **invite link** bhej sakte hain.

### Client record invite
1. Client record par → **Send invite**
2. Email jata hai link ke sath:  
   `https://<your-domain>/crm/client-invite?token=...`
3. Client form fill karke submit karta hai → record update / create

### Entity invite
1. Entity wizard invite bhejo
2. Link: `/crm/entity-invite?token=...`
3. Client entity details submit karta hai

> **Backend env:** `APP_PUBLIC_URL` sahi hona chahiye taake invite links correct domain par jayein.

---

## 12. Integrations

| Integration | CRM mein use |
|-------------|--------------|
| **Xero** | Synced contact → entity; `xeroContactId`; entity billing summary |
| **MYOB** | Synced customer → entity |
| **QuickBooks** | Synced contact → entity |
| **ABN Lookup** | Add Entity wizard mein Australian business details |
| **Email Center** | Emails entity se link; scheduled send → activity `EMAIL_LOG` |
| **Verifime** | KYC on entities/contacts/client records |
| **PI Intelligence** | External contacts → CRM lead auto-create |
| **Tasks module** | Lead activities se related tasks |

**Calendar:** Lead meetings CRM ke andar JSON notes/meetings ke tor par save hote hain — alag Google/Outlook calendar sync CRM module mein nahi hai.

---

## 13. Permissions & security

| Role | CRM access |
|------|------------|
| **USER / ADMIN** (firm staff) | Poora CRM — leads, settings, services, import, conversion |
| **CLIENT + CLIENT_PORTAL** | CRM hub redirect — internal sales tools nahi |
| **CLIENT** (limited) | Sirf allowed entities read (client record contact links ke through) |

### Plan limits
Subscription plan ke mutabiq limits ho sakti hain:
- Client records count
- Leads count
- Contacts count

Limit hit hone par naye records create block ho sakte hain — plan upgrade ya purge purane records.

---

## 14. Common workflows (step-by-step)

### A. Referral se naya client (full journey)

1. **Leads** → **Add Lead** — referral source, contact details
2. Calls/meetings → lead detail mein notes add karo
3. Kanban par stages move: New → Contacted → Qualified → Proposal → Negotiation
4. Win par status **Closed — Won**
5. **Convert to Client** → client record banta hai
6. **Add Entity** wizard — company/trust create, ABN lookup
7. Entity ko client record se link (agar wizard mein na hua)
8. **Services** → engagement create karo
9. Contact ko **portal access** do (agar client portal chahiye)
10. **Email Center** se welcome email

### B. Sirf entity add karna (existing client)

1. **Clients** → client record kholo
2. **Add Entity** (client context se) ya **Entities** → **Add Entity** + client link
3. Contacts aur ownership wizard mein set karo

### C. Xero client ko CRM mein lana

1. Integrations → Xero sync complete karo
2. **Entities** → import from Xero synced contact
3. Client record se link karo
4. Billing summary entity detail mein dekho

### D. Bulk leads migrate karna

1. `/import` → `crm_leads` CSV
2. Import complete → **Leads** Kanban par verify
3. Settings se stage labels align karo

### E. Director ko portal dena

1. **Contacts** → contact kholo / entity workspace se
2. Portal access enable
3. **Sync portal login** agar account update chahiye
4. Client `/dashboard` se login karega (CRM hub nahi)

---

## 15. Tips & troubleshooting

| Issue | Solution |
|-------|----------|
| Lead convert button nahi dikh raha | Staff role check karo; lead pehle se converted ho sakta hai |
| Entity client se link nahi | Clients → client record → link entity; ya Add Client pehle banao |
| TFN / sensitive field blank | Field protection — **Reveal** with permission |
| Kanban column order galat | CRM Settings → lead stage order save karo |
| Invite link kaam nahi karta | `APP_PUBLIC_URL` env verify karo; token expire ho sakta hai |
| Client portal user CRM dekh raha | Expected nahi — portal users ko `/crm` redirect hona chahiye |
| Duplicate “contacts” confusion | **Contacts v2** (main directory) vs legacy lead contacts — `/crm/contacts` use karo |

### Best practices
- Har won lead ko turant **Convert to Client** karo taake data client record mein structured rahe
- Client record pehle, phir entities — hierarchy consistent rahegi
- Sensitive data ke liye field protection policies set rakho
- Lead **next follow-up date** set karo — overview “Follow-up today” widget useful hai
- Custom fields sirf zaroorat par add karo — zyada fields data entry slow karti hain

---

## Quick reference — URLs

```
/crm                  → Overview
/crm/clients          → Client records
/crm/entities         → Entities list
/crm/entities?entity= → Entity detail
/crm/contacts         → Contacts directory
/crm/leads            → Lead pipeline
/crm/leads/contacts   → Lead-related contacts
/crm/services         → Service catalogue (staff)
/crm/settings         → CRM settings (staff)
/import               → CSV import hub
/crm/client-invite?token=  → Public client invite
/crm/entity-invite?token=  → Public entity invite
```

---

*Last updated: May 2026 — Portal360 CRM (portal360_web + portal360-backend)*
