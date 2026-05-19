'use client';

import { useState } from 'react';
import {
  Building2,
  Users,
  Target,
  ListTodo,
  UserPlus,
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  ArrowRight,
  Layers,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CsvImportModal } from './CsvImportModal';
import { BulkImportWizard } from './BulkImportWizard';
import type { ImportResourceType } from '@/lib/import/types';

type ImportCard = {
  resourceType: ImportResourceType;
  title: string;
  description: string;
  icon: React.ElementType;
  color: string;
  examples: string[];
};

const IMPORT_CARDS: ImportCard[] = [
  {
    resourceType: 'crm_entities',
    title: 'Clients & Entities',
    description: 'Import companies, trusts, individuals, partnerships and other entity types into your CRM.',
    icon: Building2,
    color: 'text-blue-500 bg-blue-500/10',
    examples: ['Company Name', 'ABN / ACN', 'Email', 'Address', 'Entity Type'],
  },
  {
    resourceType: 'crm_contacts',
    title: 'Contacts',
    description: 'Import individual contact records — directors, shareholders, employees and more.',
    icon: Users,
    color: 'text-violet-500 bg-violet-500/10',
    examples: ['First / Last Name', 'Email', 'Phone', 'TFN', 'Role'],
  },
  {
    resourceType: 'crm_leads',
    title: 'Leads',
    description: 'Bulk-load your sales pipeline — prospects, enquiries, and referrals.',
    icon: Target,
    color: 'text-orange-500 bg-orange-500/10',
    examples: ['Lead Name', 'Company', 'Status', 'Source', 'Estimated Value'],
  },
  {
    resourceType: 'tasks',
    title: 'Tasks',
    description: 'Import a batch of tasks straight into your Productivity Centre worksheet.',
    icon: ListTodo,
    color: 'text-green-500 bg-green-500/10',
    examples: ['Title', 'Priority', 'Due Date', 'Assigned To', 'Status'],
  },
  {
    resourceType: 'team',
    title: 'Team Members',
    description: 'Add multiple staff or client portal users to your workspace from a CSV list.',
    icon: UserPlus,
    color: 'text-pink-500 bg-pink-500/10',
    examples: ['Email', 'First Name', 'Last Name', 'Role'],
  },
];

const HOW_IT_WORKS = [
  { step: '01', title: 'Upload CSV', desc: 'Drag & drop or select any CSV file from your computer.' },
  { step: '02', title: 'AI Maps Columns', desc: 'Our AI reads your column headers and suggests field mappings instantly.' },
  { step: '03', title: 'Review & Confirm', desc: 'Adjust any mappings, preview your data, then confirm.' },
  { step: '04', title: 'Done', desc: 'Records are created and available immediately across the platform.' },
];

export function ImportHub({ variant = "standalone" }: { variant?: "standalone" | "marketplace" }) {
  const [activeModal, setActiveModal] = useState<ImportResourceType | null>(null);
  const [showBulk, setShowBulk] = useState(false);
  const [lastResult, setLastResult] = useState<{ type: ImportResourceType; success: number } | null>(null);

  const isMarketplace = variant === "marketplace";

  return (
    <div
      className={
        isMarketplace
          ? "w-full space-y-10"
          : "mx-auto max-w-5xl space-y-10 px-4 py-8"
      }
    >
      {/* Page header */}
      <div>
        <div className="flex items-center gap-3 mb-2">
          <div className="flex items-center justify-center size-10 rounded-xl bg-primary/10">
            <Upload className="size-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold">Data Import</h1>
            <p className="text-sm text-muted-foreground">
              {isMarketplace
                ? "Bulk import CSV data into CRM, tasks, and team — alongside your connected apps."
                : "Bulk import records from CSV into any module"}
            </p>
          </div>
        </div>
      </div>

      {/* Bulk import banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-2xl border border-primary/20 bg-gradient-to-r from-primary/5 to-primary/10 px-6 py-5">
        <div className="flex items-start gap-4">
          <div className="flex items-center justify-center size-10 rounded-xl bg-primary/15 shrink-0">
            <Layers className="size-5 text-primary" />
          </div>
          <div>
            <p className="text-sm font-semibold">Import All Modules at Once</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Upload CSVs for multiple modules in one session — CRM, Contacts, Leads, Tasks and Team.
              AI maps columns automatically for each file.
            </p>
          </div>
        </div>
        <Button className="shrink-0" onClick={() => setShowBulk(true)}>
          <Layers className="size-4 mr-2" />
          Start Bulk Import
        </Button>
      </div>

      {/* Last import success banner */}
      {lastResult && (
        <div className="flex items-center gap-3 bg-green-500/10 border border-green-500/20 rounded-xl px-5 py-3">
          <CheckCircle2 className="size-5 text-green-500 shrink-0" />
          <p className="text-sm text-green-700 dark:text-green-400">
            Last import: <span className="font-medium">{lastResult.success} records</span> imported into{' '}
            <span className="font-medium">{IMPORT_CARDS.find(c => c.resourceType === lastResult.type)?.title}</span>
          </p>
          <button className="ml-auto text-xs text-green-600 hover:underline" onClick={() => setLastResult(null)}>Dismiss</button>
        </div>
      )}

      {/* Import cards grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {IMPORT_CARDS.map(card => {
          const Icon = card.icon;
          return (
            <div
              key={card.resourceType}
              className="group relative flex flex-col gap-4 border border-border rounded-2xl p-5 bg-card hover:border-primary/40 hover:shadow-sm transition-all cursor-pointer"
              onClick={() => setActiveModal(card.resourceType)}
            >
              <div className="flex items-start justify-between">
                <div className={`flex items-center justify-center size-10 rounded-xl ${card.color}`}>
                  <Icon className="size-5" />
                </div>
                <ArrowRight className="size-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity mt-1" />
              </div>

              <div>
                <h3 className="font-semibold text-sm mb-1">{card.title}</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">{card.description}</p>
              </div>

              <div className="flex flex-wrap gap-1 mt-auto">
                {card.examples.map(ex => (
                  <span key={ex} className="text-[10px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground font-medium">
                    {ex}
                  </span>
                ))}
              </div>

              <Button
                size="sm"
                className="w-full mt-1"
                onClick={e => { e.stopPropagation(); setActiveModal(card.resourceType); }}
              >
                <FileSpreadsheet className="size-3.5 mr-1.5" />
                Import {card.title}
              </Button>
            </div>
          );
        })}
      </div>

      {/* How it works */}
      <div className="border border-border rounded-2xl p-6">
        <h2 className="text-sm font-semibold mb-5">How it works</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {HOW_IT_WORKS.map((step, i) => (
            <div key={step.step} className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono font-bold text-primary">{step.step}</span>
                {i < HOW_IT_WORKS.length - 1 && (
                  <div className="h-px flex-1 bg-border hidden md:block" />
                )}
              </div>
              <p className="text-sm font-medium">{step.title}</p>
              <p className="text-xs text-muted-foreground leading-relaxed">{step.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Single-module modal */}
      {activeModal && (
        <CsvImportModal
          open={!!activeModal}
          resourceType={activeModal}
          onClose={() => setActiveModal(null)}
          onSuccess={r => {
            setLastResult({ type: activeModal, success: r.success });
            setActiveModal(null);
          }}
        />
      )}

      {/* Bulk wizard */}
      <BulkImportWizard
        open={showBulk}
        onClose={() => setShowBulk(false)}
        onSuccess={results => {
          const total = results.reduce((s, r) => s + r.result.success, 0);
          if (total > 0) setLastResult({ type: results[0]?.resourceType ?? 'crm_entities', success: total });
        }}
      />
    </div>
  );
}
