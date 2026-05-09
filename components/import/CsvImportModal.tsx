'use client';

import { useRef, useState, useCallback } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  FileUp,
  Loader2,
  Sparkles,
  Upload,
  X,
  ArrowLeft,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useImportExecute, useImportPreview } from '@/hooks/use-import';
import { apiErrorMessage } from '@/lib/api-client';
import type { ColumnMapping, FieldDef, ImportPreviewResponse, ImportResourceType, MappingSuggestion } from '@/lib/import/types';

// ─── Resource labels ─────────────────────────────────────────────────────────

const RESOURCE_LABELS: Record<ImportResourceType, string> = {
  crm_entities: 'CRM Clients / Entities',
  crm_contacts: 'CRM Contacts',
  crm_leads: 'Leads',
  tasks: 'Tasks',
  team: 'Team Members',
};

type Step = 'upload' | 'mapping' | 'importing' | 'done';

interface Props {
  open: boolean;
  onClose: () => void;
  resourceType: ImportResourceType;
  /** Optional: when importing contacts for a specific entity */
  entityId?: string;
  /** Called after a successful import so parent can refetch */
  onSuccess?: (result: { success: number; skipped: number; errors: string[] }) => void;
}

export function CsvImportModal({ open, onClose, resourceType, entityId, onSuccess }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>('upload');
  const [csvContent, setCsvContent] = useState('');
  const [preview, setPreview] = useState<ImportPreviewResponse | null>(null);
  const [mappings, setMappings] = useState<ColumnMapping[]>([]);
  const [result, setResult] = useState<{ success: number; skipped: number; errors: string[] } | null>(null);
  const [executeErr, setExecuteErr] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const previewMutation = useImportPreview();
  const executeMutation = useImportExecute();

  const reset = () => {
    setStep('upload');
    setCsvContent('');
    setPreview(null);
    setMappings([]);
    setResult(null);
    setExecuteErr(null);
    previewMutation.reset();
    executeMutation.reset();
  };

  const handleClose = () => { reset(); onClose(); };

  // ─── File handling ──────────────────────────────────────────────────────────

  const processFile = useCallback(async (file: File) => {
    if (!file.name.match(/\.(csv|txt)$/i)) {
      alert('Please upload a .csv file');
      return;
    }
    const text = await file.text();
    setCsvContent(text);

    try {
      const result = await previewMutation.mutateAsync({ resourceType, csvContent: text });
      // Build initial mappings from AI suggestions (only high/medium confidence)
      const initialMappings: ColumnMapping[] = result.suggestions.map((s: MappingSuggestion) => ({
        csvColumn: s.csvColumn,
        systemField: s.confidence !== 'low' ? s.systemField : '',
      }));
      setMappings(initialMappings);
      setPreview(result);
      setStep('mapping');
    } catch {
      // error shown inline
    }
  }, [resourceType, previewMutation]);

  const onFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
    e.target.value = '';
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  };

  // ─── Execute ────────────────────────────────────────────────────────────────

  const handleImport = async () => {
    if (!csvContent) return;
    setExecuteErr(null);
    setStep('importing');
    try {
      const res = await executeMutation.mutateAsync({ resourceType, csvContent, mappings, entityId });
      setResult(res);
      setStep('done');
      onSuccess?.(res);
    } catch (e: unknown) {
      setExecuteErr(apiErrorMessage(e));
      setStep('mapping');
    }
  };

  const updateMapping = (csvColumn: string, systemField: string) => {
    setMappings(prev => prev.map(m => m.csvColumn === csvColumn ? { ...m, systemField } : m));
  };

  const confidence = (col: string): MappingSuggestion['confidence'] =>
    preview?.suggestions.find(s => s.csvColumn === col)?.confidence ?? 'low';

  const mappedCount = mappings.filter(m => m.systemField).length;

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) handleClose(); }}>
      <DialogContent showCloseButton={false} className="max-w-2xl w-full max-h-[90vh] overflow-y-auto p-0">
        {/* Header */}
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-border">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {step === 'mapping' && (
                <button onClick={() => { setStep('upload'); setPreview(null); }} className="text-muted-foreground hover:text-foreground">
                  <ArrowLeft className="size-4" />
                </button>
              )}
              <FileUp className="size-5 text-primary" />
              <div>
                <DialogTitle className="text-base font-semibold">
                  Import {RESOURCE_LABELS[resourceType]}
                </DialogTitle>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {step === 'upload' && 'Upload a CSV file to get started'}
                  {step === 'mapping' && `${preview?.totalRows ?? 0} rows found · Map your columns`}
                  {step === 'importing' && 'Importing records…'}
                  {step === 'done' && 'Import complete'}
                </p>
              </div>
            </div>
            <button onClick={handleClose} className="text-muted-foreground hover:text-foreground">
              <X className="size-4" />
            </button>
          </div>

          {/* Step indicators */}
          <div className="flex items-center gap-1 mt-3">
            {(['upload', 'mapping', 'done'] as const).map((s, i) => (
              <div key={s} className="flex items-center gap-1">
                <div className={cn(
                  'h-1.5 rounded-full transition-all',
                  step === s ? 'w-8 bg-primary' :
                  (['upload','mapping','done'].indexOf(step) > i) ? 'w-4 bg-primary/40' : 'w-4 bg-muted'
                )} />
              </div>
            ))}
            <span className="text-xs text-muted-foreground ml-2 capitalize">
              {step === 'importing' ? 'importing' : step}
            </span>
          </div>
        </DialogHeader>

        <div className="px-6 py-5">
          {/* ── Step 1: Upload ── */}
          {step === 'upload' && (
            <div className="space-y-4">
              <div
                className={cn(
                  'border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-colors',
                  dragOver ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50 hover:bg-muted/30',
                )}
                onDragOver={e => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={onDrop}
                onClick={() => fileRef.current?.click()}
              >
                <Upload className="size-8 mx-auto mb-3 text-muted-foreground" />
                <p className="text-sm font-medium">Drop your CSV here or click to browse</p>
                <p className="text-xs text-muted-foreground mt-1">Supports .csv files up to 10 MB</p>
                <input ref={fileRef} type="file" accept=".csv,.txt" className="hidden" onChange={onFileInput} />
              </div>

              {previewMutation.isPending && (
                <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground py-4">
                  <Loader2 className="size-4 animate-spin" />
                  <span>Parsing CSV and generating AI mapping suggestions…</span>
                </div>
              )}

              {previewMutation.isError && (
                <div className="flex items-center gap-2 text-sm text-destructive bg-destructive/10 rounded-lg px-4 py-3">
                  <AlertCircle className="size-4 shrink-0" />
                  <span>Failed to parse file. Check it is a valid CSV.</span>
                </div>
              )}

              <div className="text-xs text-muted-foreground space-y-1 bg-muted/40 rounded-lg p-3">
                <p className="font-medium text-foreground mb-1">Tips</p>
                <p>• First row must be column headers</p>
                <p>• Column names don't need to match exactly — AI will suggest mappings</p>
                <p>• Download a <button className="text-primary underline" onClick={e => { e.stopPropagation(); downloadTemplate(resourceType); }}>sample template</button> to get started</p>
              </div>
            </div>
          )}

          {/* ── Step 2: Column Mapping ── */}
          {step === 'mapping' && preview && (
            <div className="space-y-5">
              {/* AI banner */}
              <div className="flex items-start gap-2 bg-primary/5 border border-primary/20 rounded-lg px-4 py-3">
                <Sparkles className="size-4 text-primary mt-0.5 shrink-0" />
                <div className="text-xs">
                  <span className="font-medium text-primary">AI suggested {mappings.filter(m => m.systemField).length} of {mappings.length} mappings.</span>
                  <span className="text-muted-foreground"> Review and adjust before importing.</span>
                </div>
              </div>

              {/* Mapping table */}
              <div className="border border-border rounded-lg overflow-hidden">
                <div className="grid grid-cols-[1fr_auto_1fr] gap-0 text-xs font-medium text-muted-foreground bg-muted/40 px-4 py-2 border-b border-border">
                  <span>CSV Column</span>
                  <span />
                  <span>Maps to System Field</span>
                </div>
                <div className="divide-y divide-border max-h-64 overflow-y-auto">
                  {mappings.map(m => {
                    const conf = confidence(m.csvColumn);
                    return (
                      <div key={m.csvColumn} className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 py-2.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-sm font-mono truncate">{m.csvColumn}</span>
                          {conf === 'high' && <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-green-500/10 text-green-600 font-medium shrink-0">AI ✓</span>}
                          {conf === 'medium' && <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-yellow-500/10 text-yellow-600 font-medium shrink-0">AI ~</span>}
                        </div>
                        <ChevronRight className="size-3.5 text-muted-foreground shrink-0" />
                        <select
                          className="w-full text-sm bg-background border border-border rounded-md px-2 py-1 focus:outline-none focus:ring-1 focus:ring-primary"
                          value={m.systemField}
                          onChange={e => updateMapping(m.csvColumn, e.target.value)}
                        >
                          <option value="">— Skip this column —</option>
                          {preview.fields.map((f: FieldDef) => (
                            <option key={f.field} value={f.field}>
                              {f.label}{f.required ? ' *' : ''}
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Preview table */}
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-2">Preview (first 5 rows)</p>
                <div className="overflow-x-auto border border-border rounded-lg">
                  <table className="w-full text-xs">
                    <thead className="bg-muted/40 border-b border-border">
                      <tr>
                        {preview.headers.map(h => (
                          <th key={h} className="px-3 py-2 text-left font-medium text-muted-foreground whitespace-nowrap">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {preview.preview.map((row, i) => (
                        <tr key={i} className="hover:bg-muted/20">
                          {preview.headers.map(h => (
                            <td key={h} className="px-3 py-2 text-muted-foreground truncate max-w-[120px]">{row[h] ?? ''}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {executeErr && (
                <div className="flex items-start gap-2 text-sm text-destructive bg-destructive/10 rounded-lg px-4 py-3">
                  <AlertCircle className="size-4 shrink-0 mt-0.5" />
                  <span className="break-words">{executeErr}</span>
                </div>
              )}

              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-muted-foreground">{mappedCount} of {mappings.length} columns mapped · {preview.totalRows} rows to import</span>
                <Button onClick={handleImport} disabled={mappedCount === 0} size="sm">
                  Import {preview.totalRows} rows
                </Button>
              </div>
            </div>
          )}

          {/* ── Step 3: Importing ── */}
          {step === 'importing' && (
            <div className="flex flex-col items-center justify-center py-12 gap-4">
              <Loader2 className="size-10 animate-spin text-primary" />
              <p className="text-sm font-medium">Importing {RESOURCE_LABELS[resourceType]}…</p>
              <p className="text-xs text-muted-foreground">This may take a moment for large files</p>
            </div>
          )}

          {/* ── Step 4: Done ── */}
          {step === 'done' && result && (
            <div className="space-y-5">
              <div className="flex flex-col items-center py-8 gap-3">
                <CheckCircle2 className="size-12 text-green-500" />
                <p className="text-base font-semibold">Import Complete</p>
                <div className="flex items-center gap-3">
                  <Badge className="bg-green-500/10 text-green-600 border-green-500/20">
                    {result.success} imported
                  </Badge>
                  {result.skipped > 0 && (
                    <Badge className="bg-yellow-500/10 text-yellow-600 border-yellow-500/20">
                      {result.skipped} skipped
                    </Badge>
                  )}
                  {result.errors.length > 0 && (
                    <Badge className="bg-red-500/10 text-red-600 border-red-500/20">
                      {result.errors.length} errors
                    </Badge>
                  )}
                </div>
              </div>

              {result.errors.length > 0 && (
                <div className="border border-destructive/20 rounded-lg overflow-hidden">
                  <div className="bg-destructive/5 px-4 py-2 text-xs font-medium text-destructive border-b border-destructive/10">
                    Rows with errors
                  </div>
                  <ul className="divide-y divide-border max-h-40 overflow-y-auto">
                    {result.errors.map((e, i) => (
                      <li key={i} className="flex items-start gap-2 px-4 py-2 text-xs text-muted-foreground">
                        <AlertCircle className="size-3.5 text-destructive mt-0.5 shrink-0" />
                        {e}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex justify-between">
                <Button variant="outline" size="sm" onClick={reset}>Import Another File</Button>
                <Button size="sm" onClick={handleClose}>Done</Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Template downloader ──────────────────────────────────────────────────────

const TEMPLATES: Record<ImportResourceType, string[][]> = {
  crm_entities: [
    ['Entity Name', 'Trading Name', 'Entity Type', 'Email', 'Phone', 'ABN', 'ACN', 'TFN', 'Street', 'Suburb', 'State', 'Postcode', 'Country', 'Status', 'Notes'],
    ['Acme Pty Ltd', 'Acme', 'COMPANY', 'info@acme.com', '0400000000', '12345678901', '', '', '1 Main St', 'Sydney', 'NSW', '2000', 'Australia', 'ACTIVE', ''],
  ],
  crm_contacts: [
    ['First Name', 'Last Name', 'Email', 'Phone', 'Role', 'TFN', 'DIN', 'Date of Birth', 'Entity Name', 'Notes'],
    ['John', 'Smith', 'john@example.com', '0400000000', 'Director', '', '', '1985-06-15', 'Acme Pty Ltd', ''],
  ],
  crm_leads: [
    ['Lead Name', 'Email', 'Phone', 'Company', 'Status', 'Source', 'Estimated Value', 'Notes'],
    ['Jane Doe', 'jane@example.com', '0411000000', 'Doe Holdings', 'NEW', 'Referral', '5000', ''],
  ],
  tasks: [
    ['Task Title', 'Description', 'Status', 'Priority', 'Due Date', 'Assigned To', 'Client Name'],
    ['Prepare BAS', 'Q1 BAS preparation', 'TODO', 'HIGH', '2026-06-30', 'staff@firm.com', 'Acme Pty Ltd'],
  ],
  team: [
    ['Email', 'First Name', 'Last Name', 'Role', 'Phone'],
    ['staff@example.com', 'Sarah', 'Jones', 'USER', '0400111222'],
  ],
};

function downloadTemplate(resourceType: ImportResourceType) {
  const rows = TEMPLATES[resourceType];
  const csv = rows.map(r => r.map(c => `"${c}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${resourceType}_template.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
