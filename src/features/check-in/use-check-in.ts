import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';
import type { ApiBody, ApiData } from '@/lib/api-types';

/**
 * Server state for on-site capture (sprint 3B). Every request carries the link's token instead of
 * a session; nothing here works for, or needs, Normis' account.
 */

export type CheckInToday = ApiData<'/api/v1/check-in/today', 'get'>;
export type CheckInPerson = CheckInToday['people'][number];
export type PunchInput = ApiBody<'/api/v1/check-in/punch-in', 'post'>;
export type PunchResult = ApiData<'/api/v1/check-in/punch-in', 'post'>;
export type CheckInSearchHit = ApiData<'/api/v1/check-in/workers/search', 'get'>[number];
export type PunchType = 'in' | 'out';

const todayKey = (token: string, siteId: string | undefined) => ['check-in', token, 'today', siteId ?? 'first'];

export function useCheckInToday(token: string, siteId: string | undefined) {
  return useQuery({
    queryKey: todayKey(token, siteId),
    queryFn: () =>
      siteId
        ? apiFetch<CheckInToday>(`/check-in/today?siteId=${siteId}`, { accessToken: token })
        : apiFetch<CheckInToday>('/check-in/today', { accessToken: token }),
    // A dead link stays dead: retrying a 401 or 403 only spends the link's rate limit.
    retry: (count, error) => count < 2 && !('status' in error && [401, 403, 429].includes(error.status as number)),
    refetchOnWindowFocus: true,
  });
}

export function usePunch(token: string) {
  const queryClient = useQueryClient();
  return useMutation({
    // Two literal paths rather than one built from `type`, so the API path test can read them.
    mutationFn: ({ type, input }: { type: PunchType; input: PunchInput }) =>
      type === 'in'
        ? apiFetch<PunchResult>('/check-in/punch-in', { method: 'POST', body: input, accessToken: token })
        : apiFetch<PunchResult>('/check-in/punch-out', { method: 'POST', body: input, accessToken: token }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['check-in', token, 'today'] }),
  });
}

export function useCheckInSearch(token: string, term: string) {
  const q = term.trim();
  return useQuery({
    queryKey: ['check-in', token, 'search', q],
    queryFn: () =>
      apiFetch<CheckInSearchHit[]>(`/check-in/workers/search?q=${encodeURIComponent(q)}`, { accessToken: token }),
    enabled: q.length >= 2,
    staleTime: 30_000,
  });
}
