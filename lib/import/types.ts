export type ImportResourceType =
  | 'crm_entities'
  | 'crm_contacts'
  | 'crm_leads'
  | 'tasks'
  | 'team';

export type FieldDef = {
  field: string;
  label: string;
  required?: boolean;
};

export type MappingSuggestion = {
  csvColumn: string;
  systemField: string;
  confidence: 'high' | 'medium' | 'low';
};

export type ImportPreviewResponse = {
  headers: string[];
  preview: Record<string, string>[];
  suggestions: MappingSuggestion[];
  fields: FieldDef[];
  totalRows: number;
};

export type ImportResult = {
  success: number;
  skipped: number;
  errors: string[];
};

export type ColumnMapping = {
  csvColumn: string;
  systemField: string;
};
