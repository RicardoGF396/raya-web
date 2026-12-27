import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router';

const apiFetch = vi.fn();
vi.mock('@/lib/api-client', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api-client')>('@/lib/api-client');
  return { ...actual, apiFetch };
});

const toastSuccess = vi.fn();
vi.mock('rgf-ds', async () => {
  const actual = await vi.importActual<typeof import('rgf-ds')>('rgf-ds');
  return { ...actual, toast: Object.assign(actual.toast, { success: toastSuccess }) };
});

const { WorkersPage } = await import('@/features/catalog/workers-page');
const { WorkerSheet } = await import('@/features/people/worker-sheet');
const { useWorkerSheet } = await import('@/features/people/use-worker-sheet');

/// The shell draws the one person drawer over every page; the test mounts it the same way.
function ShellDrawer() {
  const sheet = useWorkerSheet();
  return <WorkerSheet workerId={sheet.workerId} onClose={sheet.close} />;
}

/// The Trabajadores table. Fictional people only.

const person = (id: string, fullName: string, wage: number | null) => ({
  id,
  fullName,
  alias: null,
  active: true,
  contractReceived: id === 'w1',
  payLines: [
    {
      id: `l-${id}`,
      position: 'Oficial',
      weeklyWageCents: wage,
      siteName: 'Obra Demo Norte',
      supervisorName: 'Residente Demo Uno',
    },
  ],
});

function answer(path: string) {
  if (path.startsWith('/sites')) return Promise.resolve([]);
  if (path.startsWith('/supervisors')) return Promise.resolve([]);
  if (path.startsWith('/workers?')) {
    return Promise.resolve({
      items: [person('w1', 'Ana Ejemplo', 275_000), person('w2', 'Beto Prueba', null)],
      total: 120,
      page: Number(new URLSearchParams(path.split('?')[1]).get('page')),
      pageSize: 50,
    });
  }
  if (path === '/workers/w2') {
    return Promise.resolve({
      id: 'w2',
      fullName: 'Beto Prueba',
      alias: null,
      active: true,
      contractReceived: false,
      payLines: [],
    });
  }
  return Promise.reject(new Error(`unexpected ${path}`));
}

const lastListCall = () =>
  new URLSearchParams(
    String(
      apiFetch.mock.calls
        .map((call) => call[0])
        .filter((path) => String(path).startsWith('/workers?'))
        .at(-1),
    ).split('?')[1],
  );

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/trabajadores']}>
        <Routes>
          <Route path="/trabajadores" element={<WorkersPage />} />
          <Route path="/personas/:id" element={<p>Ficha abierta</p>} />
        </Routes>
        <ShellDrawer />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  toastSuccess.mockReset();
  apiFetch.mockReset();
  apiFetch.mockImplementation(answer);
});

describe('the Trabajadores table', () => {
  it('lists the first page of active people, with their wage or the lack of one', async () => {
    renderPage();
    expect(await screen.findByText('Ana Ejemplo')).toBeInTheDocument();
    expect(screen.getByText('$2,750.00')).toBeInTheDocument();
    expect(screen.getByText('Sin sueldo')).toBeInTheDocument();
    expect(screen.getByText('1–50')).toBeInTheDocument();
    const params = lastListCall();
    expect(params.get('page')).toBe('1');
    expect(params.get('status')).toBe('active');
  });

  it('asks the API for what was typed and for the next page', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Ana Ejemplo');

    await user.click(screen.getByRole('button', { name: 'Página siguiente' }));
    await waitFor(() => expect(lastListCall().get('page')).toBe('2'));

    await user.type(screen.getByRole('textbox', { name: 'Buscar por nombre…' }), 'ana');
    await waitFor(() => expect(lastListCall().get('q')).toBe('ana'));
    // A new search starts again from the first page.
    expect(lastListCall().get('page')).toBe('1');
  });

  it('opens the person’s card in a drawer, without leaving the table', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByText('Beto Prueba'));
    const drawer = await screen.findByRole('dialog');
    expect(await within(drawer).findByRole('heading', { name: 'Beto Prueba' })).toBeInTheDocument();
    expect(within(drawer).getByText('Falta el contrato')).toBeInTheDocument();
    expect(screen.queryByText('Ficha abierta')).not.toBeInTheDocument();
  });

  it('shows a spinner in the cell while a change saves, then confirms it', async () => {
    let finish: (value: unknown) => void = () => {};
    apiFetch.mockImplementation((path: string, options?: { method?: string }) =>
      options?.method === 'PATCH'
        ? new Promise((resolve) => {
            finish = resolve;
          })
        : answer(path),
    );
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Ana Ejemplo');

    const cell = screen.getAllByRole('button', { name: 'Cambiar contrato' })[1]!;
    await user.click(cell);
    await user.click(await screen.findByRole('menuitem', { name: 'Recibido' }));

    expect(apiFetch).toHaveBeenCalledWith('/workers/w2', {
      method: 'PATCH',
      body: { contractReceived: true },
    });
    expect(within(cell).getByLabelText('Guardando')).toBeInTheDocument();
    expect(cell).toBeDisabled();
    expect(toastSuccess).not.toHaveBeenCalled();

    finish({});
    await waitFor(() => expect(within(cell).queryByLabelText('Guardando')).not.toBeInTheDocument());
    expect(toastSuccess).toHaveBeenCalledWith('Cambio guardado', {
      description: 'Beto Prueba · Contrato',
    });
  });

  it('does not confirm a change the API refused', async () => {
    apiFetch.mockImplementation((path: string, options?: { method?: string }) =>
      options?.method === 'PATCH' ? Promise.reject(new Error('no')) : answer(path),
    );
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Ana Ejemplo');
    const cell = screen.getAllByRole('button', { name: 'Cambiar contrato' })[1]!;
    await user.click(cell);
    await user.click(await screen.findByRole('menuitem', { name: 'Recibido' }));
    await waitFor(() => expect(cell).not.toBeDisabled());
    expect(toastSuccess).not.toHaveBeenCalled();
  });
});
