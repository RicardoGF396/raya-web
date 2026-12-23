import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const apiFetch = vi.fn();
vi.mock('@/lib/api-client', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api-client')>('@/lib/api-client');
  return { ...actual, apiFetch };
});

const { NewLinkDialog } = await import('@/features/links/new-link-dialog');

const site = (id: string, name: string, supervisor: string) => ({
  id,
  name,
  address: null,
  active: true,
  signatureCapture: true,
  supervisor: { id: `sup-${id}`, name: supervisor },
});

const SITES = [
  site('s1', 'Obra Demo Norte', 'Residente Demo Uno'),
  site('s2', 'Obra Demo Sur', 'Residente Demo Dos'),
  site('s3', 'Obra Demo Anáhuac', 'Residente Demo Uno'),
];

const LINKS = [
  {
    id: 'l1',
    holderName: 'Encargado Demo',
    role: 'foreman',
    active: true,
    lastUsedAt: null,
    createdAt: '2026-12-01T00:00:00.000Z',
    sites: [{ id: 's2', name: 'Obra Demo Sur' }],
    viewable: true,
  },
];

function answer(path: string, options?: { method?: string; body?: unknown }) {
  if (path.startsWith('/sites')) return Promise.resolve(SITES);
  if (path === '/access-links' && options?.method === 'POST')
    return Promise.resolve({ link: { ...LINKS[0], id: 'new', holderName: 'Nuevo' }, token: 't' });
  if (path === '/access-links') return Promise.resolve(LINKS);
  return Promise.reject(new Error(`Unexpected request: ${path}`));
}

function renderDialog() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <NewLinkDialog open onOpenChange={() => {}} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  apiFetch.mockReset();
  apiFetch.mockImplementation(answer);
});

describe('the new link dialog', () => {
  it('finds an encargado’s one obra by search, without accents, and sends only that one', async () => {
    const user = userEvent.setup();
    renderDialog();
    await user.type(screen.getByLabelText('¿Quién va a capturar?'), 'Nuevo');
    await user.click(await screen.findByRole('combobox', { name: 'Obra' }));
    await user.type(screen.getByPlaceholderText('Busca por obra o residente…'), 'anahuac');
    const options = await screen.findAllByRole('option');
    expect(options).toHaveLength(1);
    await user.click(options[0]!);

    // Choosing closes the list: an encargado's link opens one obra.
    await waitFor(() => expect(screen.queryByRole('option')).not.toBeInTheDocument());
    expect(screen.getByRole('combobox', { name: 'Obra' })).toHaveTextContent('Obra Demo Anáhuac');

    await user.click(screen.getByRole('button', { name: 'Crear link' }));
    await waitFor(() =>
      expect(apiFetch).toHaveBeenCalledWith('/access-links', {
        method: 'POST',
        body: { holderName: 'Nuevo', role: 'foreman', siteIds: ['s3'] },
      }),
    );
  });

  it('says which obras already have a link', async () => {
    const user = userEvent.setup();
    renderDialog();
    await user.click(await screen.findByRole('combobox', { name: 'Obra' }));
    const sur = await screen.findByRole('option', { name: /Obra Demo Sur/ });
    expect(sur).toHaveTextContent('Ya tiene link: Encargado Demo');
  });

  it('lets a residente’s link take several obras, found by the residente’s name', async () => {
    const user = userEvent.setup();
    renderDialog();
    await user.type(screen.getByLabelText('¿Quién va a capturar?'), 'Nuevo');
    await user.click(screen.getByRole('radio', { name: /Residente/ }));
    await user.click(await screen.findByRole('combobox', { name: 'Obras' }));
    await user.type(screen.getByPlaceholderText('Busca por obra o residente…'), 'demo uno');
    const options = await screen.findAllByRole('option');
    expect(options).toHaveLength(2);
    await user.click(options[0]!);
    await user.click(options[1]!);
    await user.keyboard('{Escape}');

    const chosen = await screen.findByRole('list', { name: 'Obras elegidas' });
    expect(within(chosen).getAllByRole('listitem')).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: 'Crear link' }));
    await waitFor(() =>
      expect(apiFetch).toHaveBeenCalledWith('/access-links', {
        method: 'POST',
        body: { holderName: 'Nuevo', role: 'supervisor', siteIds: ['s3', 's1'] },
      }),
    );
  });
});
