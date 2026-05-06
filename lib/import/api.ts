import { apiPost, apiGet } from '@/lib/api-client';
import { unwrapApiData } from '@/lib/api-envelope';
import type { ColumnMapping, FieldDef, ImportPreviewResponse, ImportResourceType, ImportResult } from './types';

export async function getImportFields(resourceType: ImportResourceType) {
  const res = await apiGet(`/api/import/fields/${resourceType}`);
  return unwrapApiData<{ fields: FieldDef[] }>(res);
}

export async function previewImport(resourceType: ImportResourceType, csvContent: string) {
  const res = await apiPost('/api/import/preview', { resourceType, csvContent });
  return unwrapApiData<ImportPreviewResponse>(res);
}

export async function executeImport(
  resourceType: ImportResourceType,
  csvContent: string,
  mappings: ColumnMapping[],
  entityId?: string,
) {
  const res = await apiPost('/api/import/execute', { resourceType, csvContent, mappings, entityId });
  return unwrapApiData<ImportResult>(res);
}
