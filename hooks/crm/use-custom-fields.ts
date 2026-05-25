"use client";

import { useQuery } from "@tanstack/react-query";
import { qk } from "@/lib/query-keys";
import { fetchCustomFields } from "@/lib/crm/api";

export type CrmCustomFieldDef = {
  id: string;
  name: string;
  label: string;
  type: "TEXT" | "NUMBER" | "BOOLEAN" | "DROPDOWN";
  attachTo: "ENTITY" | "CONTACT" | "LEAD" | "CLIENT_RECORD";
  isMasked: boolean;
  isRequired: boolean;
  options?: unknown;
};

export type CustomFieldValue = {
  fieldId: string;
  valueString?: string;
  valueNumber?: number;
  valueBoolean?: boolean;
};

export function useCustomFields(attachTo: string) {
  const { data, isLoading } = useQuery({
    queryKey: qk.crmCustomFields,
    queryFn: fetchCustomFields,
  });
  const allFields = (Array.isArray(data) ? data : []) as CrmCustomFieldDef[];
  return {
    fields: allFields.filter((f) => f.attachTo === attachTo),
    isLoading,
  };
}

export function customValuesToArray(
  values: Record<string, unknown>,
  fields: CrmCustomFieldDef[],
): CustomFieldValue[] {
  return fields
    .filter((f) => {
      const v = values[f.name];
      return v !== undefined && v !== "" && v !== null;
    })
    .map((f) => {
      const val = values[f.name];
      return {
        fieldId: f.id,
        valueString: typeof val === "string" ? val : undefined,
        valueNumber: typeof val === "number" ? val : undefined,
        valueBoolean: typeof val === "boolean" ? val : undefined,
      };
    });
}
