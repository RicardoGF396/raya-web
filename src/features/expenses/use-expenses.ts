import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';
import type { ApiBody, ApiData } from '@/lib/api-types';

/** Site expenses with their folio (sprint 5, BR-11). */

export type Expense = ApiData<'/api/v1/expenses', 'get'>[number];
export type ExpenseInput = ApiBody<'/api/v1/expenses', 'post'>;

const key = (weekId: string) => ['expenses', weekId] as const;

export const expensesQuery = (weekId: string) =>
  queryOptions({
    queryKey: key(weekId),
    queryFn: () => apiFetch<Expense[]>(`/expenses?weekId=${weekId}`),
  });

export function useExpenses(weekId: string | null) {
  return useQuery({ ...expensesQuery(weekId ?? ''), enabled: weekId !== null });
}

/// An expense changes its site's cost and the cash to withdraw, so the week's payroll follows.
function useExpenseMutation<TInput>(request: (input: TInput) => Promise<Expense>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onSuccess: (expense) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: key(expense.weekId) }),
        queryClient.invalidateQueries({ queryKey: ['weeks'] }),
      ]),
  });
}

export function useCreateExpense() {
  return useExpenseMutation((input: ExpenseInput) =>
    apiFetch<Expense>('/expenses', { method: 'POST', body: input }),
  );
}

export function useReviewExpense() {
  return useExpenseMutation((id: string) =>
    apiFetch<Expense>(`/expenses/${id}/review`, { method: 'POST', body: {} }),
  );
}

export function useCancelExpense() {
  return useExpenseMutation(({ id, reason }: { id: string; reason: string }) =>
    apiFetch<Expense>(`/expenses/${id}/cancel`, { method: 'POST', body: { reason } }),
  );
}
