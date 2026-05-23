"use client";

import { isLodgementOverdue, lodgementFrequencyLabel } from "@/lib/compliance/utils";
import type { LodgementFrequency } from "@/lib/compliance/types";

interface ClientRecord {
  clientName?: string;
  clientNumber?: string;
  clientStatus?: string;
  clientType?: string;
  profile?: {
    industry?: string;
  };
}

interface Entity {
  id: string;
  entityName: string;
  entityType?: string;
  acn?: string;
  abn?: string;
  tfn?: string;
  tradingName?: string;
  status?: string;
  email?: string;
  phone?: string;
  street?: string;
  suburb?: string;
  state?: string;
  postcode?: string;
  country?: string;
  currency?: string;
  financialYearType?: string;
  bankName?: string;
  bsb?: string;
  accountNumber?: string;
  gstRegistered?: boolean;
  atoDebtFlag?: boolean;
  div7aExposure?: boolean;
  basFrequency?: string;
  asicNextRenewalDate?: string;
  contacts?: Array<{
    id: string;
    firstName: string;
    lastName: string;
    role?: string;
    email?: string;
    phone?: string;
    isPrimaryContact?: boolean;
    hasPortalAccess?: boolean;
  }>;
  ownerships?: Array<{
    id: string;
    ownerContact?: {
      firstName: string;
      lastName: string;
      email?: string;
    };
    ownerEntity?: {
      entityName: string;
    };
    percentage?: number;
    ownershipPercentage?: number;
    sharesHeld?: number;
    shares?: number;
    shareClass?: string;
  }>;
}

interface Lodgement {
  id: string;
  entityId: string;
  entityName?: string;
  lodgementName: string;
  frequency: LodgementFrequency;
  status: string;
  dueDate: string | null;
  lodgedAt?: string | null;
}

interface OverviewStats {
  totalEntities: number;
  totalContacts: number;
  activeLodgements: number;
  overdueLodgements: number;
}

export async function generateClientWorkspaceReport(
  clientRecord: ClientRecord,
  entities: Entity[],
  clientLodgements: Lodgement[],
  overviewStats: OverviewStats
) {
  // Asynchronously import jsPDF and autoTable for performance & Next.js chunk optimization
  const { jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.width;
  const pageHeight = doc.internal.pageSize.height;

  // Colors Palette
  const PRIMARY = [11, 25, 44]; // Deep Navy
  const SECONDARY = [100, 116, 139]; // Slate Gray
  const ACCENT = [197, 168, 128]; // Muted Gold/Amber
  const LIGHT_BG = [248, 250, 252]; // Warm Slate BG
  const TEXT_COLOR = [33, 43, 54]; // Off-black text
  const BORDER_COLOR = [226, 232, 240]; // Light gray borders

  // =========================================================================
  // PAGE 1: LUXURY EXECUTIVE COVER PAGE
  // =========================================================================

  // Top Navy Banner Block
  doc.setFillColor(PRIMARY[0], PRIMARY[1], PRIMARY[2]);
  doc.rect(0, 0, pageWidth, 48, "F");

  // Gold Accent Divider Line
  doc.setFillColor(ACCENT[0], ACCENT[1], ACCENT[2]);
  doc.rect(0, 48, pageWidth, 2, "F");

  // Header Text Inside Navy Banner
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(ACCENT[0], ACCENT[1], ACCENT[2]);
  doc.text("PORTAL 360 CRM & WEALTH", 15, 20);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(248, 250, 252);
  doc.text("PORTFOLIO STRATEGIC COMPLIANCE & ASSET REPORT", 15, 28);

  // Large Executive Title & Subtitle
  doc.setFont("helvetica", "bold");
  doc.setFontSize(26);
  doc.setTextColor(PRIMARY[0], PRIMARY[1], PRIMARY[2]);
  doc.text("CLIENT WORKSPACE REPORT", 15, 75);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(SECONDARY[0], SECONDARY[1], SECONDARY[2]);
  doc.text("A Consolidated Dossier of Corporate Entities, Stakeholders, and Compliance Schedules", 15, 83);

  // Decorative Accent Divider
  doc.setFillColor(ACCENT[0], ACCENT[1], ACCENT[2]);
  doc.rect(15, 88, 60, 1.2, "F");

  // Client Executive Info Card
  doc.setFillColor(LIGHT_BG[0], LIGHT_BG[1], LIGHT_BG[2]);
  doc.rect(15, 96, pageWidth - 30, 44, "F");
  doc.setDrawColor(BORDER_COLOR[0], BORDER_COLOR[1], BORDER_COLOR[2]);
  doc.rect(15, 96, pageWidth - 30, 44, "S");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(PRIMARY[0], PRIMARY[1], PRIMARY[2]);
  doc.text(clientRecord?.clientName || "Client Workspace Profile", 22, 107);

  // Key-value pairs inside metadata block
  doc.setFontSize(9);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(SECONDARY[0], SECONDARY[1], SECONDARY[2]);
  doc.text("CLIENT NO:", 22, 117);
  doc.text("PORTFOLIO STATUS:", 22, 124);
  doc.text("PRIMARY INDUSTRY:", 22, 131);

  doc.setFont("helvetica", "normal");
  doc.setTextColor(TEXT_COLOR[0], TEXT_COLOR[1], TEXT_COLOR[2]);
  doc.text(clientRecord?.clientNumber || "—", 65, 117);
  doc.text(clientRecord?.clientStatus || "Active", 65, 124);
  doc.text(clientRecord?.profile?.industry || "Corporate Advisory / General", 65, 131);

  // Key-value right column
  doc.setFont("helvetica", "bold");
  doc.setTextColor(SECONDARY[0], SECONDARY[1], SECONDARY[2]);
  doc.text("REPORT GENERATED:", 120, 117);
  doc.text("CLIENT CLASSIFICATION:", 120, 124);

  doc.setFont("helvetica", "normal");
  doc.setTextColor(TEXT_COLOR[0], TEXT_COLOR[1], TEXT_COLOR[2]);
  doc.text(new Date().toLocaleString("en-AU", { dateStyle: "medium", timeStyle: "short" }), 165, 117);
  doc.text(clientRecord?.clientType || "Individual / Joint Services", 165, 124);

  // Executive briefing note
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(PRIMARY[0], PRIMARY[1], PRIMARY[2]);
  doc.text("EXECUTIVE OVERVIEW & PURPOSE", 15, 153);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(TEXT_COLOR[0], TEXT_COLOR[1], TEXT_COLOR[2]);
  const overviewText = doc.splitTextToSize(
    "This audit portfolio represents a structured strategic assessment compiled from the Portal 360 central data engine. It encapsulates all connected business files, active entity relationships, connected directories, and regulatory lodgement timelines managed under this workspace. It serves as a unified reference point for compliance reviews, director disclosures, tax planning, and strategic operations.",
    pageWidth - 30
  );
  doc.text(overviewText, 15, 160);

  // Summary Metrics Grid (2x2 Cards)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(PRIMARY[0], PRIMARY[1], PRIMARY[2]);
  doc.text("PORTFOLIO HIGHLIGHTS & KEY STATS", 15, 192);

  const stats = [
    { label: "CONNECTED ENTITIES", value: String(overviewStats.totalEntities), color: PRIMARY },
    { label: "CONNECTED CONTACTS", value: String(overviewStats.totalContacts), color: PRIMARY },
    { label: "ACTIVE LODGEMENTS", value: String(overviewStats.activeLodgements), color: [16, 185, 129] }, // Emerald Green
    { label: "OVERDUE OBLIGATIONS", value: String(overviewStats.overdueLodgements), color: overviewStats.overdueLodgements > 0 ? [239, 68, 68] : PRIMARY }, // Red if > 0
  ];

  const cardW = (pageWidth - 30 - 9) / 2;
  const cardH = 22;

  stats.forEach((st, i) => {
    const row = Math.floor(i / 2);
    const col = i % 2;
    const x = 15 + col * (cardW + 9);
    const y = 199 + row * (cardH + 8);

    doc.setFillColor(LIGHT_BG[0], LIGHT_BG[1], LIGHT_BG[2]);
    doc.rect(x, y, cardW, cardH, "F");
    doc.setDrawColor(BORDER_COLOR[0], BORDER_COLOR[1], BORDER_COLOR[2]);
    doc.rect(x, y, cardW, cardH, "S");

    // Left Colored Stat Pill Accent
    doc.setFillColor(st.color[0], st.color[1], st.color[2]);
    doc.rect(x, y, 2.5, cardH, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(SECONDARY[0], SECONDARY[1], SECONDARY[2]);
    doc.text(st.label, x + 7, y + 7);

    doc.setFontSize(16);
    doc.setTextColor(st.color[0], st.color[1], st.color[2]);
    doc.text(st.value, x + 7, y + 16);
  });

  // Footer Cover Page Note
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(SECONDARY[0], SECONDARY[1], SECONDARY[2]);
  doc.text("CONFIDENTIAL PORTFOLIO RECORD — INTENDED FOR INTERNAL AND ADVISORY USE ONLY", pageWidth / 2, 280, { align: "center" });

  // =========================================================================
  // PAGE 2: ENTITIES SUMMARY
  // =========================================================================
  doc.addPage();
  let currentY = 22;

  // Section 1 Header
  doc.setFillColor(ACCENT[0], ACCENT[1], ACCENT[2]);
  doc.rect(15, currentY, 2, 6, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(PRIMARY[0], PRIMARY[1], PRIMARY[2]);
  doc.text("1. CORPORATE STRUCTURE & ENTITIES SUMMARY", 20, currentY + 5);

  currentY += 12;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(TEXT_COLOR[0], TEXT_COLOR[1], TEXT_COLOR[2]);
  doc.text("An inventory of all legal structures, trading bodies, and entities operating within this client workspace group.", 15, currentY);

  currentY += 6;

  // Entities Table
  const entitiesHead = [["Entity Name", "Type", "ABN", "ACN", "Contacts", "Status"]];
  const entitiesBody = entities.map((e) => [
    e.entityName || "Unnamed Entity",
    (e.entityType || "").replace(/_/g, " "),
    e.abn || "—",
    e.acn || "—",
    String(e.contacts?.length || 0),
    e.status || "ACTIVE",
  ]);

  autoTable(doc, {
    startY: currentY,
    head: entitiesHead,
    body: entitiesBody,
    theme: "striped",
    headStyles: {
      fillColor: [PRIMARY[0], PRIMARY[1], PRIMARY[2]],
      textColor: [255, 255, 255],
      fontSize: 8.5,
      fontStyle: "bold",
    },
    bodyStyles: {
      fontSize: 8,
      textColor: [TEXT_COLOR[0], TEXT_COLOR[1], TEXT_COLOR[2]],
    },
    columnStyles: {
      0: { fontStyle: "bold" },
    },
    margin: { left: 15, right: 15 },
  });

  currentY = (doc as any).previousAutoTable?.finalY ?? currentY + 10;
  currentY += 12;

  // Overdue Compliance Alert Box
  if (overviewStats.overdueLodgements > 0) {
    doc.setFillColor(254, 242, 242); // Light red
    doc.rect(15, currentY, pageWidth - 30, 22, "F");
    doc.setDrawColor(252, 165, 165); // Red border
    doc.rect(15, currentY, pageWidth - 30, 22, "S");

    // Red Accent Strip
    doc.setFillColor(239, 68, 68);
    doc.rect(15, currentY, 3, 22, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(220, 38, 38);
    doc.text("ATTENTION REQUIRED: PENDING COMPLIANCE ISSUES DETECTED", 22, currentY + 7);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(127, 29, 29);
    doc.text(
      `This strategic corporate structure currently has ${overviewStats.overdueLodgements} outstanding / overdue compliance lodgement obligations.`,
      22,
      currentY + 13
    );
    doc.text("Immediate lodgement review is highly advised to prevent regulatory audit markers or administrative penalties.", 22, currentY + 17);

    currentY += 32;
  }

  // =========================================================================
  // PAGE 3+: LEGAL ENTITY DOSSIERS
  // =========================================================================
  if (entities.length > 0) {
    doc.addPage();
    currentY = 22;

    // Section 2 Header
    doc.setFillColor(ACCENT[0], ACCENT[1], ACCENT[2]);
    doc.rect(15, currentY, 2, 6, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(PRIMARY[0], PRIMARY[1], PRIMARY[2]);
    doc.text("2. CORPORATE ENTITY DOSSIERS", 20, currentY + 5);

    currentY += 12;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(TEXT_COLOR[0], TEXT_COLOR[1], TEXT_COLOR[2]);
    doc.text("Exhaustive registration profiles, financial parameters, and structures mapping for individual connected entities.", 15, currentY);

    currentY += 8;

    for (let index = 0; index < entities.length; index++) {
      const e = entities[index];

      // Entity Title Band
      doc.setFillColor(PRIMARY[0], PRIMARY[1], PRIMARY[2]);
      doc.rect(15, currentY, pageWidth - 30, 8, "F");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(255, 255, 255);
      doc.text(`🏢  ${e.entityName.toUpperCase()}  (${e.entityType?.replace(/_/g, " ") || "COMPANY"})`, 19, currentY + 5.5);

      currentY += 8;

      // Dossier scorecard Table
      const address = `${e.street || ""}, ${e.suburb || ""}, ${e.state || ""} ${e.postcode || ""}`.trim();
      const dossierBody = [
        ["Trading Name", e.tradingName || "—", "Registered Address", address || "No address on record"],
        ["Email ID", e.email || "—", "Phone Number", e.phone || "—"],
        ["Entity Type", (e.entityType || "").replace(/_/g, " "), "ABN / ACN", `${e.abn || "—"} / ${e.acn || "—"}`],
        ["GST Status", e.gstRegistered ? "Registered" : "Not Registered", "ATO Debt Flag", e.atoDebtFlag ? "YES" : "No Debt Recorded"],
        ["BAS Frequency", e.basFrequency || "—", "ASIC Renewal", e.asicNextRenewalDate ? new Date(e.asicNextRenewalDate).toLocaleDateString() : "—"],
        ["Div7A Exposure", e.div7aExposure ? "YES" : "No Exposure", "Bank / Currency", `${e.bankName || "—"} (${e.currency || "AUD"})`],
      ];

      autoTable(doc, {
        startY: currentY,
        body: dossierBody,
        theme: "grid",
        styles: {
          fontSize: 7.5,
          textColor: [TEXT_COLOR[0], TEXT_COLOR[1], TEXT_COLOR[2]],
          cellPadding: 2,
        },
        columnStyles: {
          0: { fontStyle: "bold", fillColor: [LIGHT_BG[0], LIGHT_BG[1], LIGHT_BG[2]], cellWidth: 30 },
          2: { fontStyle: "bold", fillColor: [LIGHT_BG[0], LIGHT_BG[1], LIGHT_BG[2]], cellWidth: 30 },
        },
        margin: { left: 15, right: 15 },
      });

      currentY = (doc as any).previousAutoTable?.finalY ?? currentY + 10;
      currentY += 4;

      // Directors & Shareholders Sub-Grid
      const directors = (e.contacts || []).filter((c) => c.role?.toLowerCase() === "director");
      const ownerships = e.ownerships || [];

      // Mini text lists
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(PRIMARY[0], PRIMARY[1], PRIMARY[2]);
      doc.text("Management & Ownership Matrix:", 16, currentY + 3);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(TEXT_COLOR[0], TEXT_COLOR[1], TEXT_COLOR[2]);
      const dirText = directors.map((d) => `${d.firstName} ${d.lastName}`).join(" · ");
      doc.text(`Directors: ${dirText || "No active directors recorded"}`, 16, currentY + 7);

      currentY += 10;

      // Shareholders table if present
      if (ownerships.length > 0) {
        const ownerRows = ownerships.map((o) => {
          const ownerName = o.ownerContact
            ? `${o.ownerContact.firstName} ${o.ownerContact.lastName}`
            : o.ownerEntity
              ? `🏢 ${o.ownerEntity.entityName}`
              : "Unknown Owner";
          return [
            ownerName,
            o.ownerContact ? "Individual" : "Entity",
            o.percentage != null || o.ownershipPercentage != null
              ? `${o.percentage ?? o.ownershipPercentage}%`
              : "—",
            String(o.sharesHeld ?? o.shares ?? "—"),
            o.shareClass || "—",
          ];
        });

        autoTable(doc, {
          startY: currentY,
          head: [["Owner Name", "Type", "Ownership %", "Shares", "Class"]],
          body: ownerRows,
          theme: "striped",
          styles: {
            fontSize: 7,
            cellPadding: 1.5,
          },
          headStyles: {
            fillColor: [100, 116, 139], // Secondary slate color
            textColor: [255, 255, 255],
            fontSize: 7,
          },
          margin: { left: 16, right: 16 },
        });

        currentY = (doc as any).previousAutoTable?.finalY ?? currentY + 10;
        currentY += 12;
      } else {
        doc.setFont("helvetica", "italic");
        doc.setFontSize(7.5);
        doc.setTextColor(SECONDARY[0], SECONDARY[1], SECONDARY[2]);
        doc.text("No active shareholding or corporate ownership records documented.", 16, currentY);
        currentY += 12;
      }

      // Handle page overflow inside dossiers loop gracefully
      if (currentY > pageHeight - 50 && index < entities.length - 1) {
        doc.addPage();
        currentY = 22;
      }
    }
  }

  // =========================================================================
  // PAGE 4: COMPREHENSIVE CONTACTS DIRECTORY
  // =========================================================================
  const allContacts: Array<{ contact: any; entityName: string }> = [];
  entities.forEach((e) => {
    if (Array.isArray(e.contacts)) {
      e.contacts.forEach((c) => {
        allContacts.push({ contact: c, entityName: e.entityName });
      });
    }
  });

  if (allContacts.length > 0) {
    doc.addPage();
    currentY = 22;

    // Section 3 Header
    doc.setFillColor(ACCENT[0], ACCENT[1], ACCENT[2]);
    doc.rect(15, currentY, 2, 6, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(PRIMARY[0], PRIMARY[1], PRIMARY[2]);
    doc.text("3. COMPREHENSIVE CONTACTS DIRECTORY", 20, currentY + 5);

    currentY += 12;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(TEXT_COLOR[0], TEXT_COLOR[1], TEXT_COLOR[2]);
    doc.text("An overview database of directors, authorized contacts, and personnel tied to the corporate workspace.", 15, currentY);

    currentY += 6;

    const contactsHead = [["Contact Name", "Role", "Entity Link", "Email Address", "Phone Number", "Portal"]];
    const contactsBody = allContacts.map((item) => [
      `${item.contact.firstName} ${item.contact.lastName}${item.contact.isPrimaryContact ? " (Primary)" : ""}`,
      item.contact.role || "Associated Person",
      item.entityName,
      item.contact.email || "—",
      item.contact.phone || "—",
      item.contact.hasPortalAccess ? "Active" : "No Access",
    ]);

    autoTable(doc, {
      startY: currentY,
      head: contactsHead,
      body: contactsBody,
      theme: "striped",
      headStyles: {
        fillColor: [PRIMARY[0], PRIMARY[1], PRIMARY[2]],
        textColor: [255, 255, 255],
        fontSize: 8.5,
        fontStyle: "bold",
      },
      bodyStyles: {
        fontSize: 8,
        textColor: [TEXT_COLOR[0], TEXT_COLOR[1], TEXT_COLOR[2]],
      },
      columnStyles: {
        0: { fontStyle: "bold" },
      },
      margin: { left: 15, right: 15 },
    });
  }

  // =========================================================================
  // PAGE 5: ACTIVE COMPLIANCE TIMELINE & LOGS
  // =========================================================================
  if (clientLodgements.length > 0) {
    doc.addPage();
    currentY = 22;

    // Section 4 Header
    doc.setFillColor(ACCENT[0], ACCENT[1], ACCENT[2]);
    doc.rect(15, currentY, 2, 6, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(PRIMARY[0], PRIMARY[1], PRIMARY[2]);
    doc.text("4. ACTIVE COMPLIANCE TIMELINE & LOGS", 20, currentY + 5);

    currentY += 12;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(TEXT_COLOR[0], TEXT_COLOR[1], TEXT_COLOR[2]);
    doc.text("A comprehensive ledger of tax, audit, and legal lodgement obligation dates mapped to individual company files.", 15, currentY);

    currentY += 6;

    const complianceHead = [["Compliance Title", "Entity Name", "Frequency", "Status", "Due Date"]];
    const complianceBody = clientLodgements.map((l) => {
      const entName = entities.find((e) => e.id === l.entityId)?.entityName || l.entityName || "—";
      const isOverdue = isLodgementOverdue(l.dueDate, l.lodgedAt || null);
      const statusText = isOverdue ? `${l.status} (OVERDUE)` : l.status;
      return [
        l.lodgementName,
        entName,
        lodgementFrequencyLabel(l.frequency),
        statusText,
        l.dueDate ? new Date(l.dueDate).toLocaleDateString("en-AU") : "—",
      ];
    });

    autoTable(doc, {
      startY: currentY,
      head: complianceHead,
      body: complianceBody,
      theme: "striped",
      headStyles: {
        fillColor: [PRIMARY[0], PRIMARY[1], PRIMARY[2]],
        textColor: [255, 255, 255],
        fontSize: 8.5,
        fontStyle: "bold",
      },
      bodyStyles: {
        fontSize: 8,
        textColor: [TEXT_COLOR[0], TEXT_COLOR[1], TEXT_COLOR[2]],
      },
      columnStyles: {
        0: { fontStyle: "bold" },
        3: { fontStyle: "bold" },
      },
      margin: { left: 15, right: 15 },
    });
  }

  // =========================================================================
  // GLOBAL RUN: POST-PROCESSING HEADER/FOOTER PAGE NUMBER INJECTION
  // =========================================================================
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);

    // Draw header divider & title on Page 2 and beyond
    if (i > 1) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(PRIMARY[0], PRIMARY[1], PRIMARY[2]);
      doc.text("PORTAL 360  |  CLIENT WORKSPACE EXECUTIVE DOSSIER", 15, 11);

      doc.setDrawColor(BORDER_COLOR[0], BORDER_COLOR[1], BORDER_COLOR[2]);
      doc.setLineWidth(0.2);
      doc.line(15, 13, pageWidth - 15, 13);
    }

    // Draw footer divider & page numbers on ALL pages
    doc.setDrawColor(BORDER_COLOR[0], BORDER_COLOR[1], BORDER_COLOR[2]);
    doc.setLineWidth(0.2);
    doc.line(15, pageHeight - 14, pageWidth - 15, pageHeight - 14);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(SECONDARY[0], SECONDARY[1], SECONDARY[2]);
    doc.text(`Report Compiled on ${new Date().toLocaleDateString("en-AU")}`, 15, pageHeight - 9);
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - 15, pageHeight - 9, { align: "right" });
  }

  // Save/Download PDF locally in user's browser
  const formattedClientName = (clientRecord?.clientName || "workspace")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_");
  doc.save(`client_workspace_${formattedClientName}_report.pdf`);
}
