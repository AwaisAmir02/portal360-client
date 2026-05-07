'use client';

import { useMutation } from '@tanstack/react-query';
import { executeImport, previewImport } from '@/lib/import/api';
import type { ColumnMapping, ImportResourceType } from '@/lib/import/types';

export function useImportPreview() {
  return useMutation({
    mutationFn: ({ resourceType, csvContent }: { resourceType: ImportResourceType; csvContent: string }) =>
      previewImport(resourceType, csvContent),
  });
}

export function useImportExecute() {
  return useMutation({
    mutationFn: ({
      resourceType,
      csvContent,
      mappings,
      entityId,
    }: {
      resourceType: ImportResourceType;
      csvContent: string;
      mappings: ColumnMapping[];
      entityId?: string;
    }) => executeImport(resourceType, csvContent, mappings, entityId),
  });
}
