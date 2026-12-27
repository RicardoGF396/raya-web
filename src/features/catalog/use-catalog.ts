import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';
import type { ApiData } from '@/lib/api-types';

/** Sites, supervisors and workers: the lists the rest of the app picks from. */

export interface Supervisor {
  id: string;
  name: string;
  active: boolean;
}

export interface Site {
  id: string;
  name: string;
  address: string | null;
  active: boolean;
  signatureCapture: boolean;
  supervisor: { id: string; name: string } | null;
}

/// Obras, residentes and puestos change only from this app, which refetches them after each change,
/// so another read within five minutes would only bring back the same list.
const CATALOG_STALE_MS = 5 * 60_000;

export const sitesQuery = (includeInactive = false) =>
  queryOptions({
    queryKey: ['sites', { includeInactive }],
    queryFn: () => apiFetch<Site[]>(`/sites?includeInactive=${includeInactive}`),
    staleTime: CATALOG_STALE_MS,
  });

export function useSites(includeInactive = false) {
  return useQuery(sitesQuery(includeInactive));
}

export const supervisorsQuery = (includeInactive = false) =>
  queryOptions({
    queryKey: ['supervisors', { includeInactive }],
    queryFn: () => apiFetch<Supervisor[]>(`/supervisors?includeInactive=${includeInactive}`),
    staleTime: CATALOG_STALE_MS,
  });

export function useSupervisors(includeInactive = false) {
  return useQuery(supervisorsQuery(includeInactive));
}

function useCatalogMutation<TInput>(request: (input: TInput) => Promise<unknown>, keys: string[]) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    // Returned, so the mutation settles only once the lists hold the change: a cell that closed
    // its editor before the refetch landed would show the old value for a moment.
    onSuccess: () =>
      Promise.all(keys.map((key) => queryClient.invalidateQueries({ queryKey: [key] }))),
  });
}

export function useCreateSupervisor() {
  return useCatalogMutation<{ name: string }>(
    (body) => apiFetch('/supervisors', { method: 'POST', body }),
    ['supervisors'],
  );
}

export function useSetSupervisorActive() {
  return useCatalogMutation<{ id: string; active: boolean }>(
    ({ id, active }) => apiFetch(`/supervisors/${id}`, { method: 'PATCH', body: { active } }),
    ['supervisors', 'sites'],
  );
}

export interface CreateSiteInput {
  name: string;
  address?: string | null;
  supervisorId?: string | null;
  /// Sprint 3B: the site records attendance with signatures on a phone.
  signatureCapture?: boolean;
}

export function useCreateSite() {
  return useCatalogMutation<CreateSiteInput>(
    (body) => apiFetch('/sites', { method: 'POST', body }),
    ['sites'],
  );
}

export function useUpdateSite() {
  return useCatalogMutation<{ id: string } & Partial<CreateSiteInput> & { active?: boolean }>(
    ({ id, ...body }) => apiFetch(`/sites/${id}`, { method: 'PATCH', body }),
    ['sites'],
  );
}

export interface CreateWorkerInput {
  fullName: string;
  alias?: string | null;
  position: string;
  siteId?: string | null;
  ignoreSimilar?: boolean;
}

export interface CreateWorkerResult {
  worker: { id: string; fullName: string } | null;
  similar: Array<{ id: string; fullName: string; similarity: number }>;
}

export function useCreateWorker() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateWorkerInput) =>
      apiFetch<CreateWorkerResult>('/workers', { method: 'POST', body }),
    onSuccess: (result) => {
      // Near-matches came back instead of an alta: nothing changed, so nothing to refetch.
      if (result.worker) void queryClient.invalidateQueries({ queryKey: ['workers'] });
    },
  });
}

export function useSetWorkerActive() {
  return useCatalogMutation<{ id: string; active: boolean }>(
    ({ id, active }) => apiFetch(`/workers/${id}`, { method: 'PATCH', body: { active } }),
    ['workers'],
  );
}

/// The cells of the Residentes table: rename, or alta/baja. Sites show their supervisor's name.
export function useUpdateSupervisor() {
  return useCatalogMutation<{ id: string; name?: string; active?: boolean }>(
    ({ id, ...body }) => apiFetch(`/supervisors/${id}`, { method: 'PATCH', body }),
    ['supervisors', 'sites', 'workers'],
  );
}

/// The cells of the Trabajadores table: name, contract and alta/baja.
export function useUpdateWorker() {
  return useCatalogMutation<{
    id: string;
    fullName?: string;
    contractReceived?: boolean;
    active?: boolean;
  }>(({ id, ...body }) => apiFetch(`/workers/${id}`, { method: 'PATCH', body }), ['workers']);
}

// ------------------------------------------------------------------ puestos

export type Position = ApiData<'/api/v1/positions', 'get'>[number];

export function usePositions() {
  return useQuery({
    queryKey: ['positions'],
    queryFn: () => apiFetch<Position[]>('/positions'),
    staleTime: CATALOG_STALE_MS,
  });
}

export function useCreatePosition() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: string) =>
      apiFetch<Position>('/positions', { method: 'POST', body: { name } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['positions'] }),
  });
}

/// A rename reaches every pay line with the puesto, so everything that shows one is refreshed.
export function useRenamePosition() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) =>
      apiFetch<Position>(`/positions/${id}`, { method: 'PATCH', body: { name } }),
    onSuccess: () => queryClient.invalidateQueries(),
  });
}

export function useDeletePosition() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch(`/positions/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['positions'] }),
  });
}
