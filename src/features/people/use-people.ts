import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';

/** Server state for sprint 2: finding people, their card, and the two writes. */

export interface SearchHit {
  id: string;
  fullName: string;
  alias: string | null;
  active: boolean;
  payLines: Array<{
    id: string;
    position: string;
    weeklyWageCents: number | null;
    siteName: string | null;
    supervisorName: string | null;
  }>;
}

export interface WageEntry {
  id: string;
  amountCents: number;
  revision: number;
  weekStartsOn: string;
  authorizedBy: string;
  authorizedAt: string;
  reason: string | null;
  inForce: boolean;
}

export interface TransferEntry {
  id: string;
  fromSiteName: string | null;
  toSiteName: string;
  effectiveDate: string;
  reason: string | null;
}

export interface WorkerCard {
  id: string;
  fullName: string;
  alias: string | null;
  active: boolean;
  contractReceived: boolean;
  payLines: Array<{
    id: string;
    position: string;
    active: boolean;
    currentSite: { id: string; name: string } | null;
    supervisorName: string | null;
    wageHistory: WageEntry[];
    transfers: TransferEntry[];
  }>;
}

export interface DayAssignment {
  date: string;
  dayIndex: number;
  siteId: string | null;
  siteName: string | null;
}

/// Two letters is the shortest search the API accepts.
export const MIN_SEARCH_LENGTH = 2;

export function useWorkerSearch(term: string) {
  const trimmed = term.trim();
  return useQuery({
    queryKey: ['workers', 'search', trimmed],
    queryFn: () => apiFetch<SearchHit[]>(`/workers/search?q=${encodeURIComponent(trimmed)}`),
    enabled: trimmed.length >= MIN_SEARCH_LENGTH,
    // Keep the last answer on screen while the next letter's is on its way, but not once the
    // term is too short to search: then there is no answer to show.
    placeholderData: (previous) => (trimmed.length >= MIN_SEARCH_LENGTH ? previous : undefined),
    // The same few names get typed again and again while somebody works through a list.
    staleTime: 30_000,
  });
}

export function useWorkerCard(workerId: string | undefined) {
  return useQuery({
    queryKey: ['workers', workerId],
    queryFn: () => apiFetch<WorkerCard>(`/workers/${workerId}`),
    enabled: Boolean(workerId),
  });
}

export function usePayLineWeek(payLineId: string | undefined, weekStart: string) {
  return useQuery({
    queryKey: ['pay-lines', payLineId, 'week', weekStart],
    queryFn: () => apiFetch<DayAssignment[]>(`/pay-lines/${payLineId}/week?weekStart=${weekStart}`),
    enabled: Boolean(payLineId),
  });
}

export interface TransferInput {
  payLineId: string;
  toSiteId: string;
  effectiveDate: string;
  reason?: string | null;
}

export function useCreateTransfer(workerId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: TransferInput) =>
      apiFetch<{ id: string; reassignedDays: number }>('/transfers', {
        method: 'POST',
        body: input,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['workers', workerId] });
      void queryClient.invalidateQueries({ queryKey: ['pay-lines'] });
      void queryClient.invalidateQueries({ queryKey: ['workers', 'search'] });
      void queryClient.invalidateQueries({ queryKey: ['workers', 'list'] });
    },
  });
}

export interface WageInput {
  payLineId: string;
  amountCents: number;
  effectiveWeekStart: string;
  authorizedBy: string;
  reason?: string | null;
}

export function useAuthorizeWage(workerId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: WageInput) =>
      apiFetch<{ id: string; revision: number; corrects: { revision: number } | null }>(
        '/weekly-wages',
        { method: 'POST', body: input },
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['workers', workerId] });
      void queryClient.invalidateQueries({ queryKey: ['workers', 'search'] });
      void queryClient.invalidateQueries({ queryKey: ['workers', 'list'] });
    },
  });
}
