import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';
import type { ApiData } from '@/lib/api-types';

/** How much of the Supabase plan is used: the database and the stored files. */

export type Usage = ApiData<'/api/v1/usage', 'get'>;

export function useUsage() {
  return useQuery({
    queryKey: ['usage'],
    queryFn: () => apiFetch<Usage>('/usage'),
    // Space grows by the week, not by the minute.
    staleTime: 10 * 60_000,
  });
}

export type UsageTone = 'ok' | 'near' | 'full';

/// Green up to 70 %, yellow up to 90 %, red beyond: time to clean up or move to a paid plan.
export function usageTone(share: number): UsageTone {
  if (share >= 0.9) return 'full';
  if (share >= 0.7) return 'near';
  return 'ok';
}

/// Bytes the way the Supabase dashboard counts them (1 MB = 1024 KB), in Mexican Spanish.
export function formatBytes(bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const digits = unit === 0 || value >= 100 ? 0 : 1;
  return `${value.toLocaleString('es-MX', { maximumFractionDigits: digits })} ${units[unit]}`;
}
