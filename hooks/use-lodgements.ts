"use client";

import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";

export type Lodgement = {
  _id: string;
  organisationId?: string;
  organisationName: string;
  isChild?: boolean;
  childId?: string;
  childName?: string;
  type: string;
  frequency: string;
  financialYear: string;
  periodLabel: string;
  periodStart: string;
  periodEnd: string;
  dueDate: string;
  extensionDate?: string;
  hasExtension: boolean;
  status: string;
  taskId?: string | null;
  quarter?: number;
  month?: number;
  // Old API fields
  entityName?: string;
  entity?: {
    id?: string;
    entityName?: string;
    isGroup?: boolean;
    isChild?: boolean;
  };
};

type LodgementsResponse = {
  success: boolean;
  count?: number;
  data: Lodgement[] | {
    success: boolean;
    count: number;
    data: Lodgement[];
    entity?: any;
  };
};

// Normalize lodgement data to ensure consistent format
function normalizeLodgement(lodgement: any): Lodgement {
  return {
    ...lodgement,
    // Ensure organisationName exists (from old API's entity.entityName or new API's organisationName)
    organisationName: lodgement.organisationName || 
                     lodgement.entity?.entityName || 
                     lodgement.entityName || 
                     'Unknown Organization',
    // Ensure organisationId exists
    organisationId: lodgement.organisationId || lodgement.entity?.id || '',
    // Normalize status to uppercase
    status: (lodgement.status || 'UPCOMING').toUpperCase(),
  };
}

async function fetchLodgements() {
  try {
    const raw = await apiGet<LodgementsResponse>("/api/V2/organisations/lodgements/all");
    
    console.log('Lodgements API raw response:', raw);
    
    // Handle nested response structure from old API
    // Old API returns: { success: true, data: { success: true, count: X, data: [...] } }
    // New API returns: { success: true, count: X, data: [...] }
    
    let lodgements: any[] = [];
    
    if (raw.data) {
      // Check if it's the old nested structure
      if (typeof raw.data === 'object' && 'data' in raw.data && Array.isArray(raw.data.data)) {
        lodgements = raw.data.data;
        console.log('Using old nested structure, found lodgements:', lodgements.length);
      }
      // Check if it's the new flat structure
      else if (Array.isArray(raw.data)) {
        lodgements = raw.data;
        console.log('Using new flat structure, found lodgements:', lodgements.length);
      }
    }
    
    // Normalize all lodgements to ensure consistent format
    const normalized = lodgements.map(normalizeLodgement);
    console.log('Normalized lodgements:', normalized);
    return normalized;
  } catch (error) {
    console.error('Failed to fetch lodgements:', error);
    return [];
  }
}

export function useLodgementsQuery(enabled = true) {
  const query = useQuery({
    queryKey: ["lodgements"],
    queryFn: fetchLodgements,
    enabled: enabled && typeof window !== 'undefined',
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
  
  console.log('useLodgementsQuery - enabled:', enabled, 'window:', typeof window, 'data:', query.data);
  
  return {
    ...query,
    data: query.data || [],
  };
}
