import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const apiFetch = vi.fn(async (path: string) => {
  if (path.startsWith('/sites')) {
    return [
      { id: '6f1c-uno', name: 'Obra Uno', address: null, active: true, signatureCapture: false, supervisor: null },
      { id: '9b2d-dos', name: 'Obra Dos', address: null, active: true, signatureCapture: false, supervisor: null },
    ];
  }
  throw new Error(`Unexpected request: ${path}`);
});
vi.mock('@/lib/api-client', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api-client')>('@/lib/api-client');
  return { ...actual, apiFetch };
});

const { TransferDialog } = await import('@/features/people/transfer-dialog');

describe('the transfer dialog', () => {
  it('shows the chosen site by name — Base UI shows the raw id unless the Select gets its items', async () => {
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <TransferDialog
          open
          onOpenChange={() => {}}
          workerId="worker-1"
          workerName="Juan Prueba"
          payLineId="pay-line-1"
          currentSiteId="6f1c-uno"
        />
      </QueryClientProvider>,
    );

    const picker = await screen.findByRole('combobox');
    expect(picker).toHaveTextContent('Elige una obra');

    await user.click(picker);
    await user.click(await screen.findByRole('option', { name: 'Obra Dos' }));

    await waitFor(() => expect(picker).toHaveTextContent('Obra Dos'));
    expect(picker).not.toHaveTextContent('9b2d-dos');
  });
});
