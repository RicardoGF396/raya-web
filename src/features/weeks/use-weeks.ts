import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';
import type { ApiBody, ApiData } from '@/lib/api-types';

/** Weeks, their payroll, closing and Monday's Saturday list (sprint 4). */

export type WeekSummary = ApiData<'/api/v1/weeks/overview', 'get'>[number];
export type WeekPayroll = ApiData<'/api/v1/weeks/{id}/payroll', 'get'>;
export type PersonPay = WeekPayroll['people'][number];
export type SiteCost = WeekPayroll['sites'][number];
export type CloseCheck = ApiData<'/api/v1/weeks/{id}/close-check', 'get'>;
export type Pending = CloseCheck['pendings'][number];
export type CloseWeekInput = ApiBody<'/api/v1/weeks/{id}/close', 'post'>;
export type SaturdayList = ApiData<'/api/v1/weeks/{id}/saturday', 'get'>;
export type SaturdayRow = SaturdayList['rows'][number];

const weeksKey = ['weeks'] as const;

export const weekSummariesQuery = () =>
  queryOptions({
    queryKey: [...weeksKey, 'overview'],
    queryFn: () => apiFetch<WeekSummary[]>('/weeks/overview'),
  });

export function useWeekSummaries() {
  return useQuery(weekSummariesQuery());
}

export function useWeekPayroll(weekId: string) {
  return useQuery({
    queryKey: [...weeksKey, weekId, 'payroll'],
    queryFn: () => apiFetch<WeekPayroll>(`/weeks/${weekId}/payroll`),
  });
}

/// Read when the closing dialog opens, so the list is what is pending right now.
export function useCloseCheck(weekId: string, enabled: boolean) {
  return useQuery({
    queryKey: [...weeksKey, weekId, 'close-check'],
    queryFn: () => apiFetch<CloseCheck>(`/weeks/${weekId}/close-check`),
    enabled,
    staleTime: 0,
  });
}

export function useCloseWeek(weekId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CloseWeekInput) =>
      apiFetch<unknown>(`/weeks/${weekId}/close`, { method: 'POST', body: input }),
    // ['weeks', …] also holds the attendance screen's week, so its lock follows at once.
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: weeksKey }),
        queryClient.invalidateQueries({ queryKey: ['attendance'] }),
      ]),
  });
}

export function useSaturdayList(weekId: string, enabled = true) {
  return useQuery({
    queryKey: [...weeksKey, weekId, 'saturday'],
    queryFn: () => apiFetch<SaturdayList>(`/weeks/${weekId}/saturday`),
    enabled,
  });
}

export function useConfirmSaturday(weekId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (absentPayLineIds: string[]) =>
      apiFetch<SaturdayList>(`/weeks/${weekId}/confirm-saturday`, {
        method: 'POST',
        body: { absentPayLineIds },
      }),
    onSuccess: (list) => {
      queryClient.setQueryData([...weeksKey, weekId, 'saturday'], list);
      // The discounts land in the next week's payroll.
      return queryClient.invalidateQueries({ queryKey: weeksKey });
    },
  });
}
