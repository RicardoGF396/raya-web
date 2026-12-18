import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';
import type { paths } from '@/types/api';

/** Shape comes from the API's own OpenAPI document; run `npm run api:types` after changing it. */
export type Health =
  paths['/api/v1/health']['get']['responses'][200]['content']['application/json']['data'];

export function useHealth() {
  return useQuery({
    queryKey: ['health'],
    queryFn: () => apiFetch<Health>('/health'),
    refetchInterval: 60_000,
    retry: 1,
  });
}
