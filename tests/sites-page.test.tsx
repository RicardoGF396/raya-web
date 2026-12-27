import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';

const apiFetch = vi.fn();
vi.mock('@/lib/api-client', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api-client')>('@/lib/api-client');
  return { ...actual, apiFetch };
});

const { SitesPage } = await import('@/features/catalog/sites-page');

/// The Obras table. Fictional obras only.

const site = (id: string, name: string, address: string | null) => ({
  id,
  name,
  address,
  active: true,
  signatureCapture: false,
  supervisor: null,
});

function answer(path: string, options?: { method?: string }) {
  if (options?.method === 'PATCH') return Promise.resolve({});
  if (path.startsWith('/sites'))
    return Promise.resolve([
      site('s1', 'Obra Demo Norte', 'Av. Ejemplo 100, Col. Demo'),
      site('s2', 'Obra Demo Sur', null),
    ]);
  if (path.startsWith('/supervisors')) return Promise.resolve([]);
  return Promise.reject(new Error(`unexpected ${path}`));
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <SitesPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  apiFetch.mockReset();
  apiFetch.mockImplementation(answer);
});

describe('the Obras table', () => {
  it('shows each obra’s address, or that it has none', async () => {
    renderPage();
    expect(await screen.findByText('Av. Ejemplo 100, Col. Demo')).toBeInTheDocument();
    expect(screen.getByText('Sin dirección')).toBeInTheDocument();
  });

  it('changes the address in place', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Sin dirección');
    await user.click(screen.getAllByRole('button', { name: 'Editar dirección' })[1]!);
    const field = screen.getByRole('textbox', { name: 'Dirección' });
    expect(field).toHaveAttribute('maxlength', '300');
    await user.type(field, 'Calle Demo 5{Enter}');
    await waitFor(() =>
      expect(apiFetch).toHaveBeenCalledWith('/sites/s2', {
        method: 'PATCH',
        body: { address: 'Calle Demo 5' },
      }),
    );
  });

  it('clears an address when the cell is emptied', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Av. Ejemplo 100, Col. Demo');
    await user.click(screen.getAllByRole('button', { name: 'Editar dirección' })[0]!);
    await user.clear(screen.getByRole('textbox', { name: 'Dirección' }));
    await user.keyboard('{Enter}');
    await waitFor(() =>
      expect(apiFetch).toHaveBeenCalledWith('/sites/s1', {
        method: 'PATCH',
        body: { address: null },
      }),
    );
  });
});
