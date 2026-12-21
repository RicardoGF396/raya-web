import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';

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

export function useSites(includeInactive = false) {
  return useQuery({
    queryKey: ['sites', { includeInactive }],
    queryFn: () => apiFetch<Site[]>(`/sites?includeInactive=${includeInactive}`),
    staleTime: 60_000,
  });
}

export function useSupervisors(includeInactive = false) {
  return useQuery({
    queryKey: ['supervisors', { includeInactive }],
    queryFn: () =>
      apiFetch<Supervisor[]>(`/supervisors?includeInactive=${includeInactive}`),
    staleTime: 60_000,
  });
}

function useCatalogMutation<TInput>(
  request: (input: TInput) => Promise<unknown>,
  keys: string[],
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onSuccess: () => {
      for (const key of keys) void queryClient.invalidateQueries({ queryKey: [key] });
    },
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
