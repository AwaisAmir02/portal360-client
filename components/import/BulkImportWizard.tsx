'use client';

import { useState, useRef, useCallback } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  FileUp,
  ListTodo,
  Loader2,
  Sparkles,
  Target,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { previewImport, executeImport } from '@/lib/import/api';
import type {
  ColumnMapping,
  FieldDef,
  ImportPreviewResponse,
  ImportResourceType,
  ImportResult,
  MappingSuggestion,
} from '@/lib/import/types';

// ─── Module definitions ───────────────────────────────────────────────────────

const MODULES = [
  { resourceType: 'crm_entities' as ImportResourceType, label: 'Clients & Entities', icon: Building2, color: 'text-blue-500 bg-blue-500/10' },
  { resourceType: 'crm_contacts' as ImportResourceType, label: 'CRM Contacts', icon: Users, color: 'text-violet-500 bg-violet-500/10' },
  { resourceType: 'crm_leads' as ImportResourceType, label: 'Leads', icon: Target, color: 'text-orange-500 bg-orange-500/10' },
  { resourceType: 'tasks' as ImportResourceType, label: 'Tasks', icon: ListTodo, color: 'text-green-500 bg-green-500/10' },
  { resourceType: 'team' as ImportResourceType, label: 'Team Members', icon: UserPlus, color: 'text-pink-500 bg-pink-500/10' },
] as const;

type ModuleStatus = 'idle' | 'loading' | 'mapped' | 'running' | 'done' | 'error';

interface ModuleSetup {
  resourceType: ImportResourceType;
  selected: boolean;
  csvContent: string;
  fileName: string;
  preview: ImportPreviewResponse | null;
  mappings: ColumnMapping[];
  previewLoading: boolean;
  previewError: string | null;
  expanded: boolean;
  status: ModuleStatus;
  result?: ImportResult;
  errorMsg?: string;
}

type WizardPhase = 'setup' | 'running' | 'done';

interface Props {
  open: boolean;
  onClose: () => void;
  onSuccess?: (results: Array<{ resourceType: ImportResourceType; result: ImportResult }>) => void;
}

function makeInitialModules(): ModuleSetup[] {
  return MODULES.map(m => ({
    resourceType: m.resourceType,
    selected: true,
    csvContent: '',
    fileName: '',
    preview: null,
    mappings: [],
    previewLoading: false,
    previewError: null,
    expanded: false,
    status: 'idle',
  }));
}

// ─── Component ────────────────────────────────────────────────────────────────

export function BulkImportWizard({ open, onClose, onSuccess }: Props) {
  const [phase, setPhase] = useState<WizardPhase>('setup');
  const [modules, setModules] = useState<ModuleSetup[]>(makeInitialModules);
  const fileRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const updateModule = useCallback(
    (resourceType: ImportResourceType, updates: Partial<ModuleSetup>) =>
      setModules(prev =>
        prev.map(m => (m.resourceType === resourceType ? { ...m, ...updates } : m)),
      ),
    [],
  );

  const handleFile = useCallback(
    async (resourceType: ImportResourceType, file: File) => {
      if (!file.name.match(/\.(csv|txt)$/i)) {
        alert('Please upload a .csv file');
        return;
      }
      const text = await file.text();
      updateModule(resourceType, {
        csvContent: text,
        fileName: file.name,
        previewLoading: true,
        previewError: null,
        expanded: true,
        status: 'loading',
        selected: true,
      });

      try {
        const res = await previewImport(resourceType, text);
        const initialMappings: ColumnMapping[] = res.suggestions.map((s: MappingSuggestion) => ({
          csvColumn: s.csvColumn,
          systemField: s.confidence !== 'low' ? s.systemField : '',
        }));
        updateModule(resourceType, {
          preview: res,
          mappings: initialMappings,
          previewLoading: false,
          status: 'mapped',
        });
      } catch (e: unknown) {
        updateModule(resourceType, {
          previewLoading: false,
          previewError: (e as Error)?.message ?? 'Failed to parse file',
          status: 'error',
        });
      }
    },
    [updateModule],
  );

  const updateMapping = useCallback(
    (resourceType: ImportResourceType, csvColumn: string, systemField: string) =>
      setModules(prev =>
        prev.map(m =>
          m.resourceType !== resourceType
            ? m
            : { ...m, mappings: m.mappings.map(mp => (mp.csvColumn === csvColumn ? { ...mp, systemField } : mp)) },
        ),
      ),
    [],
  );

  const readyModules = modules.filter(m => m.selected && m.status === 'mapped');
  const canImport = readyModules.length > 0 && phase === 'setup';

  const handleImportAll = async () => {
    setPhase('running');
    const results: Array<{ resourceType: ImportResourceType; result: ImportResult }> = [];

    for (const m of modules) {
      if (!m.selected || m.status !== 'mapped') continue;
      updateModule(m.resourceType, { status: 'running' });
      try {
        const result = await executeImport(m.resourceType, m.csvContent, m.mappings);
        updateModule(m.resourceType, { status: 'done', result });
        results.push({ resourceType: m.resourceType, result });
      } catch (e: unknown) {
        updateModule(m.resourceType, {
          status: 'error',
          errorMsg: (e as Error)?.message ?? 'Import failed',
        });
      }
    }

    setPhase('done');
    onSuccess?.(results);
  };

  const handleClose = () => {
    setPhase('setup');
    setModules(makeInitialModules());
    onClose();
  };

  const totalSuccess = modules.reduce((sum, m) => sum + (m.result?.success ?? 0), 0);
  const totalRows = readyModules.reduce((s, m) => s + (m.preview?.totalRows ?? 0), 0);
  const isRunningPhase = phase === 'running' || phase === 'done';

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) handleClose(); }}>
      <DialogContent showCloseButton={false} className="max-w-3xl w-full max-h-[92vh] overflow-hidden flex flex-col p-0">
        {/* Header */}
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-border shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center size-9 rounded-xl bg-primary/10 shrink-0">
                <Upload className="size-4 text-primary" />
              </div>
              <div>
                <DialogTitle className="text-base font-semibold">Import All Modules</DialogTitle>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {phase === 'setup' && 'Upload CSVs for any modules — AI maps columns automatically'}
                  {phase === 'running' && 'Importing modules one by one…'}
                  {phase === 'done' && `Done — ${totalSuccess} total records imported`}
                </p>
              </div>
            </div>
            <button onClick={handleClose} className="text-muted-foreground hover:text-foreground shrink-0">
              <X className="size-4" />
            </button>
          </div>
        </DialogHeader>

        {/* Module list */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
          {MODULES.map(mod => {
            const ms = modules.find(m => m.resourceType === mod.resourceType)!;
            const Icon = mod.icon;
            const confidenceOf = (col: string) =>
              ms.preview?.suggestions.find(s => s.csvColumn === col)?.confidence ?? 'low';

            return (
              <div
                key={mod.resourceType}
                className={cn(
                  'border rounded-xl transition-all',
                  ms.status === 'done' ? 'border-green-500/30 bg-green-500/5' :
                  ms.status === 'error' && phase !== 'setup' ? 'border-destructive/30 bg-destructive/5' :
                  ms.status === 'running' ? 'border-primary/40 bg-primary/5' :
                  ms.status === 'mapped' ? 'border-primary/25' :
                  'border-border',
                )}
              >
                {/* Row header */}
                <div className="flex items-center gap-3 p-4">
                  {/* Checkbox — hide during run/done */}
                  {!isRunningPhase && (
                    <input
                      type="checkbox"
                      checked={ms.selected}
                      onChange={e => updateModule(mod.resourceType, { selected: e.target.checked })}
                      className="size-4 rounded accent-primary shrink-0"
                    />
                  )}

                  {/* Icon */}
                  <div className={cn('flex items-center justify-center size-8 rounded-lg shrink-0', mod.color)}>
                    <Icon className="size-4" />
                  </div>

                  {/* Label + status */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium">{mod.label}</span>

                      {ms.status === 'idle' && (
                        <span className="text-[10px] text-muted-foreground">No file</span>
                      )}
                      {ms.status === 'loading' && (
                        <span className="flex items-center gap-1 text-[10px] text-primary">
                          <Loader2 className="size-3 animate-spin" /> Analysing…
                        </span>
                      )}
                      {ms.status === 'mapped' && (
                        <Badge className="text-[10px] px-2 py-0.5 bg-primary/10 text-primary border-primary/20">
                          {ms.preview?.totalRows ?? 0} rows · {ms.mappings.filter(m => m.systemField).length}/{ms.mappings.length} mapped
                        </Badge>
                      )}
                      {ms.status === 'running' && (
                        <span className="flex items-center gap-1 text-[10px] text-primary">
                          <Loader2 className="size-3 animate-spin" /> Importing…
                        </span>
                      )}
                      {ms.status === 'done' && (
                        <Badge className="text-[10px] px-2 py-0.5 bg-green-500/10 text-green-600 border-green-500/20">
                          <CheckCircle2 className="size-3 mr-1 inline" />
                          {ms.result?.success ?? 0} imported
                          {(ms.result?.skipped ?? 0) > 0 && ` · ${ms.result!.skipped} skipped`}
                        </Badge>
                      )}
                      {ms.status === 'error' && phase !== 'setup' && (
                        <Badge className="text-[10px] px-2 py-0.5 bg-destructive/10 text-destructive border-destructive/20">
                          Failed
                        </Badge>
                      )}
                    </div>
                    {ms.fileName && (
                      <p className="text-[11px] text-muted-foreground mt-0.5 truncate">{ms.fileName}</p>
                    )}
                  </div>

                  {/* Action buttons — only in setup phase */}
                  {!isRunningPhase && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      {(ms.status === 'idle' || ms.status === 'error') && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs"
                          onClick={() => fileRefs.current[mod.resourceType]?.click()}
                        >
                          <FileUp className="size-3.5 mr-1.5" />
                          Upload CSV
                        </Button>
                      )}
                      {ms.status === 'mapped' && (
                        <>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 text-xs text-muted-foreground"
                            onClick={() => fileRefs.current[mod.resourceType]?.click()}
                          >
                            Replace
                          </Button>
                          <button
                            className="text-muted-foreground hover:text-foreground p-1"
                            onClick={() => updateModule(mod.resourceType, { expanded: !ms.expanded })}
                          >
                            {ms.expanded ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
                          </button>
                        </>
                      )}
                      <input
                        ref={el => { fileRefs.current[mod.resourceType] = el; }}
                        type="file"
                        accept=".csv,.txt"
                        className="hidden"
                        onChange={e => {
                          const f = e.target.files?.[0];
                          if (f) void handleFile(mod.resourceType, f);
                          e.target.value = '';
                        }}
                      />
                    </div>
                  )}
                </div>

                {/* Collapsible mapping section */}
                {ms.expanded && ms.preview && ms.status === 'mapped' && !isRunningPhase && (
                  <div className="px-4 pb-4 space-y-3 border-t border-border/50 pt-3">
                    {/* AI banner */}
                    <div className="flex items-center gap-2 bg-primary/5 border border-primary/15 rounded-lg px-3 py-2">
                      <Sparkles className="size-3.5 text-primary shrink-0" />
                      <span className="text-xs text-primary font-medium">
                        AI suggested {ms.mappings.filter(m => m.systemField).length} of {ms.mappings.length} mappings
                      </span>
                    </div>

                    {/* Mapping table */}
                    <div className="border border-border rounded-lg overflow-hidden">
                      <div className="grid grid-cols-[1fr_auto_1fr] text-[11px] font-medium text-muted-foreground bg-muted/40 px-3 py-1.5 border-b border-border">
                        <span>CSV Column</span>
                        <span />
                        <span>Maps to System Field</span>
                      </div>
                      <div className="divide-y divide-border max-h-52 overflow-y-auto">
                        {ms.mappings.map(mp => {
                          const conf = confidenceOf(mp.csvColumn);
                          return (
                            <div key={mp.csvColumn} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 py-2">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="text-xs font-mono truncate">{mp.csvColumn}</span>
                                {conf === 'high' && (
                                  <span className="text-[9px] px-1.5 rounded-full bg-green-500/10 text-green-600 shrink-0">AI ✓</span>
                                )}
                                {conf === 'medium' && (
                                  <span className="text-[9px] px-1.5 rounded-full bg-yellow-500/10 text-yellow-600 shrink-0">AI ~</span>
                                )}
                              </div>
                              <ChevronRight className="size-3 text-muted-foreground shrink-0" />
                              <select
                                className="w-full text-xs bg-background border border-border rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-primary"
                                value={mp.systemField}
                                onChange={e => updateMapping(mod.resourceType, mp.csvColumn, e.target.value)}
                              >
                                <option value="">— Skip this column —</option>
                                {ms.preview?.fields.map((f: FieldDef) => (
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
                  </div>
                )}

                {/* Parse error in setup phase */}
                {ms.previewError && phase === 'setup' && (
                  <div className="px-4 pb-3 flex items-center gap-2 text-xs text-destructive">
                    <AlertCircle className="size-3.5 shrink-0" />
                    {ms.previewError}
                  </div>
                )}

                {/* Import error in done phase */}
                {ms.errorMsg && phase === 'done' && (
                  <div className="px-4 pb-3 flex items-center gap-2 text-xs text-destructive">
                    <AlertCircle className="size-3.5 shrink-0" />
                    {ms.errorMsg}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-border bg-muted/20 shrink-0">
          {phase === 'setup' && (
            <div className="flex items-center justify-between gap-4">
              <span className="text-xs text-muted-foreground">
                {readyModules.length === 0
                  ? 'Upload at least one CSV to begin'
                  : `${readyModules.length} module${readyModules.length !== 1 ? 's' : ''} ready · ${totalRows} total rows`}
              </span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={handleClose}>Cancel</Button>
                <Button size="sm" disabled={!canImport} onClick={() => void handleImportAll()}>
                  <Upload className="size-3.5 mr-1.5" />
                  Import All ({readyModules.length})
                </Button>
              </div>
            </div>
          )}

          {phase === 'running' && (
            <div className="flex items-center gap-3 justify-center py-1">
              <Loader2 className="size-4 animate-spin text-primary" />
              <span className="text-sm text-muted-foreground">Processing…</span>
            </div>
          )}

          {phase === 'done' && (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="size-5 text-green-500 shrink-0" />
                <span className="text-sm font-medium">
                  {totalSuccess} records imported across {modules.filter(m => m.status === 'done').length} module{modules.filter(m => m.status === 'done').length !== 1 ? 's' : ''}
                </span>
              </div>
              <Button size="sm" onClick={handleClose}>Close</Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
