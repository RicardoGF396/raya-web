import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { mondayOf } from '@/lib/week';

const apiFetch = vi.fn();
vi.mock('@/lib/api-client', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api-client')>('@/lib/api-client');
  return { ...actual, apiFetch };
});

const { WorkerSheet } = await import('@/features/people/worker-sheet');

/// One fictional person with one pay line and no wage yet.
const worker = {
  id: 'w1',
  fullName: 'Beto Prueba',
  alias: null,
  active: true,
  contractReceived: false,
  payLines: [
    {
      id: 'line-1',
      position: 'Oficial',
      currentSite: { id: 'site-a', name: 'Obra Demo Norte' },
      supervisorName: 'Residente Demo Uno',
      wageHistory: [],
      transfers: [],
    },
  ],
};

function answer(path: string) {
  if (path === '/workers/w1') return Promise.resolve(worker);
  if (path.startsWith('/pay-lines/')) return Promise.resolve([]);
  if (path === '/weeks/overview') return Promise.resolve([]);
  if (path.startsWith('/sites')) {
    return Promise.resolve([
      { id: 'site-a', name: 'Obra Demo Norte', address: null, active: true, signatureCapture: false, supervisor: null },
      { id: 'site-b', name: 'Obra Demo Sur', address: null, active: true, signatureCapture: false, supervisor: null },
    ]);
  }
  if (path === '/weekly-wages') return Promise.resolve({ id: 'wage-1', revision: 1, corrects: null });
  return Promise.reject(new Error(`unexpected ${path}`));
}

beforeEach(() => {
  apiFetch.mockReset();
  apiFetch.mockImplementation(answer);
});

function renderSheet(onClose = () => {}) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <WorkerSheet workerId="w1" onClose={onClose} />
    </QueryClientProvider>,
  );
}

describe('the forms inside the person drawer', () => {
  it('says plainly there is no wage yet, once, with a way to authorize one', async () => {
    renderSheet();
    const drawer = await screen.findByRole('dialog');
    await within(drawer).findByRole('heading', { name: 'Beto Prueba' });

    expect(within(drawer).getAllByText('Todavía no tiene un sueldo autorizado.')).toHaveLength(1);
    expect(within(drawer).queryByText('Historial de sueldos')).not.toBeInTheDocument();
    expect(within(drawer).getAllByRole('button', { name: 'Autorizar sueldo' })).toHaveLength(2);
  });

  it('authorizes a wage in place of the ficha, with no dialog over the drawer, and goes back', async () => {
    const user = userEvent.setup();
    renderSheet();
    const drawer = await screen.findByRole('dialog');
    await within(drawer).findByRole('heading', { name: 'Beto Prueba' });

    await user.click(within(drawer).getAllByRole('button', { name: 'Autorizar sueldo' })[0]!);

    // Still the one dialog: the drawer, now showing the form.
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    const form = within(drawer).getByRole('form', { name: 'Autorizar sueldo' });
    expect(within(drawer).queryByRole('heading', { name: 'Beto Prueba' })).not.toBeInTheDocument();
    expect(within(form).getByRole('textbox', { name: 'Sueldo semanal' })).toHaveFocus();
    expect(within(form).getByText('$')).toBeInTheDocument();

    await user.keyboard('3500');
    await user.type(within(form).getByRole('textbox', { name: 'Quién lo autorizó' }), 'Normis');
    await user.click(within(form).getByRole('button', { name: 'Autorizar' }));

    await waitFor(() =>
      expect(apiFetch).toHaveBeenCalledWith('/weekly-wages', {
        method: 'POST',
        body: {
          payLineId: 'line-1',
          amountCents: 350_000,
          effectiveWeekStart: mondayOf(),
          authorizedBy: 'Normis',
          reason: null,
        },
      }),
    );
    expect(await within(drawer).findByRole('heading', { name: 'Beto Prueba' })).toBeInTheDocument();
  });

  it('picks the week with the week picker, not a date field', async () => {
    const user = userEvent.setup();
    renderSheet();
    const drawer = await screen.findByRole('dialog');
    await within(drawer).findByRole('heading', { name: 'Beto Prueba' });
    await user.click(within(drawer).getAllByRole('button', { name: 'Autorizar sueldo' })[0]!);

    const form = within(drawer).getByRole('form', { name: 'Autorizar sueldo' });
    // Stepping the week is a button inside the form: it must not submit it.
    await user.click(within(form).getByRole('button', { name: 'Semana siguiente' }));
    expect(apiFetch).not.toHaveBeenCalledWith('/weekly-wages', expect.anything());
    expect(within(form).getByRole('button', { name: /^Elegir la semana/ })).toBeInTheDocument();
    expect(form.querySelector('input[type="date"]')).toBeNull();
  });

  it('goes back to the ficha on Escape and on Cancelar, without closing the drawer', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderSheet(onClose);
    const drawer = await screen.findByRole('dialog');
    await within(drawer).findByRole('heading', { name: 'Beto Prueba' });

    await user.click(within(drawer).getByRole('button', { name: 'Mover de obra' }));
    within(drawer).getByRole('form', { name: 'Mover de obra' });
    await user.click(within(drawer).getByRole('textbox', { name: 'Motivo' }));
    await user.keyboard('{Escape}');
    expect(await within(drawer).findByRole('heading', { name: 'Beto Prueba' })).toBeInTheDocument();

    await user.click(within(drawer).getByRole('button', { name: 'Mover de obra' }));
    await user.click(within(drawer).getByRole('button', { name: 'Cancelar' }));
    expect(await within(drawer).findByRole('heading', { name: 'Beto Prueba' })).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});
