import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';
import type { ApiBody, ApiData } from '@/lib/api-types';

/** Agreements with the engineer, per supervisor (sprint 5, BR-14). */

export type Agreement = ApiData<'/api/v1/agreements', 'get'>[number];
export type AgreementInput = ApiBody<'/api/v1/agreements', 'post'>;
export type Decision = ApiBody<'/api/v1/agreements/{id}/decide', 'post'>['decision'];

const key = (weekId: string) => ['agreements', weekId] as const;

export const agreementsQuery = (weekId: string) =>
  queryOptions({
    queryKey: key(weekId),
    queryFn: () => apiFetch<Agreement[]>(`/agreements?weekId=${weekId}`),
  });

export function useAgreements(weekId: string | null) {
  return useQuery({ ...agreementsQuery(weekId ?? ''), enabled: weekId !== null });
}

function useAgreementMutation<TInput>(request: (input: TInput) => Promise<Agreement>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    // Approved agreements are paid in cash, so the week's totals follow.
    onSuccess: (agreement) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: key(agreement.weekId) }),
        queryClient.invalidateQueries({ queryKey: ['weeks'] }),
      ]),
  });
}

export function useCreateAgreement() {
  return useAgreementMutation((input: AgreementInput) =>
    apiFetch<Agreement>('/agreements', { method: 'POST', body: input }),
  );
}

export function useDecideAgreement() {
  return useAgreementMutation(({ id, decision }: { id: string; decision: Decision }) =>
    apiFetch<Agreement>(`/agreements/${id}/decide`, { method: 'POST', body: { decision } }),
  );
}

export function useCancelAgreement() {
  return useAgreementMutation(({ id, reason }: { id: string; reason: string }) =>
    apiFetch<Agreement>(`/agreements/${id}/cancel`, { method: 'POST', body: { reason } }),
  );
}
