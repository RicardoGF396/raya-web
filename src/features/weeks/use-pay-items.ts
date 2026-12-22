import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';
import type { ApiBody, ApiData } from '@/lib/api-types';

/** Concepts per person (sprint 5, BR-10), captured from the week's payroll. */

export type PayItem = ApiData<'/api/v1/pay-items', 'get'>[number];
export type PayItemInput = ApiBody<'/api/v1/pay-items', 'post'>;

const key = (weekId: string) => ['pay-items', weekId] as const;

export function usePayItems(weekId: string) {
  return useQuery({
    queryKey: key(weekId),
    queryFn: () => apiFetch<PayItem[]>(`/pay-items?weekId=${weekId}`),
  });
}

function usePayItemMutation<TInput>(request: (input: TInput) => Promise<PayItem>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    // A concept moves the person's envelope, the site's cost and the cash to withdraw.
    onSuccess: (item) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: key(item.weekId) }),
        queryClient.invalidateQueries({ queryKey: ['weeks'] }),
      ]),
  });
}

export function useCreatePayItem() {
  return usePayItemMutation((input: PayItemInput) =>
    apiFetch<PayItem>('/pay-items', { method: 'POST', body: input }),
  );
}

export function useCancelPayItem() {
  return usePayItemMutation(({ id, reason }: { id: string; reason: string }) =>
    apiFetch<PayItem>(`/pay-items/${id}/cancel`, { method: 'POST', body: { reason } }),
  );
}

export const PAY_ITEM_LABELS: Record<PayItem['type'], string> = {
  transport_allowance: 'Apoyo de pasaje',
  bonus: 'Bono',
  back_pay: 'Reposición',
  shortage: 'Faltante',
  extra: 'Extra',
};

/// BR-10: the shortage subtracts; everything else adds.
export const signedPayItem = (item: Pick<PayItem, 'type' | 'amountCents'>) =>
  item.type === 'shortage' ? -item.amountCents : item.amountCents;
