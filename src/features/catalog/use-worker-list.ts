import { keepPreviousData, queryOptions, useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';
import type { ApiData } from '@/lib/api-types';

/** The Trabajadores table: the roster a page at a time, filtered on the server. */

export type WorkerList = ApiData<'/api/v1/workers', 'get'>;
export type WorkerListItem = WorkerList['items'][number];

export interface WorkerListParams {
  page: number;
  pageSize: number;
  q: string;
  status: 'active' | 'inactive' | 'all';
  siteId?: string;
  supervisorId?: string;
  missingWage: boolean;
}

export const workerListQuery = (params: WorkerListParams) =>
  queryOptions({
    queryKey: ['workers', 'list', params],
    queryFn: () => {
      const search = new URLSearchParams({
        page: String(params.page),
        pageSize: String(params.pageSize),
        q: params.q,
        status: params.status,
        missingWage: String(params.missingWage),
      });
      if (params.siteId) search.set('siteId', params.siteId);
      if (params.supervisorId) search.set('supervisorId', params.supervisorId);
      return apiFetch<WorkerList>(`/workers?${search.toString()}`);
    },
    staleTime: 30_000,
  });

export function useWorkerList(params: WorkerListParams) {
  // Paging or typing keeps the last page on screen until the next one arrives.
  return useQuery({ ...workerListQuery(params), placeholderData: keepPreviousData });
}
