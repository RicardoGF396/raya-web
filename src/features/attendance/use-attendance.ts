import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';
import type { ApiBody, ApiData } from '@/lib/api-types';

/** Server state for the attendance matrix (sprint 3). */

export type Week = NonNullable<ApiData<'/api/v1/weeks', 'get'>>;
export type OpenWeekResult = ApiData<'/api/v1/weeks', 'post'>;
export type AttendanceMatrix = ApiData<'/api/v1/weeks/{id}/attendance', 'get'>;
export type MatrixRow = AttendanceMatrix['rows'][number];
export type MatrixCell = MatrixRow['cells'][number];
export type AttendanceChange = ApiBody<'/api/v1/weeks/{id}/attendance', 'post'>['changes'][number];
export type SaveResult = ApiData<'/api/v1/weeks/{id}/attendance', 'post'>;

/// The week starting on `monday`, or null while nobody has opened it. Reading never opens one.
export const weekQuery = (monday: string) =>
  queryOptions({
    queryKey: ['weeks', monday],
    queryFn: () => apiFetch<Week | null>(`/weeks?date=${monday}`),
  });

export function useWeek(monday: string) {
  return useQuery(weekQuery(monday));
}

export function useOpenWeek() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (monday: string) =>
      apiFetch<OpenWeekResult>('/weeks', { method: 'POST', body: { date: monday } }),
    onSuccess: (result) => {
      queryClient.setQueryData(['weeks', result.week.startsOn], result.week);
      void queryClient.invalidateQueries({ queryKey: ['attendance', result.week.id] });
    },
  });
}

export const attendanceMatrixQuery = (weekId: string, siteId: string) =>
  queryOptions({
    queryKey: ['attendance', weekId, siteId],
    queryFn: () => apiFetch<AttendanceMatrix>(`/weeks/${weekId}/attendance?siteId=${siteId}`),
  });

export function useAttendanceMatrix(weekId: string | undefined, siteId: string | undefined) {
  return useQuery({
    ...attendanceMatrixQuery(weekId ?? '', siteId ?? ''),
    enabled: Boolean(weekId && siteId),
  });
}

export function useSaveAttendance(weekId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (changes: AttendanceChange[]) =>
      apiFetch<SaveResult>(`/weeks/${weekId}/attendance`, { method: 'POST', body: { changes } }),
    // Every site of the week: a day saved here can grey out a cell on another site's grid.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['attendance', weekId] }),
  });
}

export type SiteProgress = ApiData<'/api/v1/weeks/{id}/progress', 'get'>[number];

/// Every site of the week with what is left on it. Under ['attendance', weekId], so saving any
/// site's days refreshes it too.
export const siteProgressQuery = (weekId: string, supervisorId: string | null) =>
  queryOptions({
    queryKey: ['attendance', weekId, 'progress', supervisorId],
    // Written out in full, both ways: the API-paths contract test reads these literals.
    queryFn: () =>
      supervisorId
        ? apiFetch<SiteProgress[]>(`/weeks/${weekId}/progress?supervisorId=${supervisorId}`)
        : apiFetch<SiteProgress[]>(`/weeks/${weekId}/progress`),
  });

export function useSiteProgress(weekId: string | undefined, supervisorId: string | null) {
  return useQuery({ ...siteProgressQuery(weekId ?? '', supervisorId), enabled: Boolean(weekId) });
}

export function useSiteReview(weekId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ siteId, reviewed }: { siteId: string; reviewed: boolean }) =>
      apiFetch(`/weeks/${weekId}/sites/${siteId}/review`, {
        method: reviewed ? 'POST' : 'DELETE',
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['attendance', weekId, 'progress'] }),
  });
}
