import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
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
  // The residente's id is the one in SUPERVISORS, so his obras are found by it.
  supervisor: { id: supervisor === 'Residente Demo Uno' ? 'sup-s1' : 'sup-s2', name: supervisor },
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
    holderId: 'w-old',
    role: 'foreman',
    active: true,
    lastUsedAt: null,
    createdAt: '2026-12-01T00:00:00.000Z',
    sites: [{ id: 's2', name: 'Obra Demo Sur' }],
    viewable: true,
  },
  {
    id: 'l2',
    holderName: 'Residente Demo Dos',
    holderId: 'sup-s2',
    role: 'supervisor',
    active: true,
    lastUsedAt: null,
    createdAt: '2026-12-01T00:00:00.000Z',
    sites: [{ id: 's2', name: 'Obra Demo Sur' }],
    viewable: true,
  },
];

const SUPERVISORS = [
  { id: 'sup-s1', name: 'Residente Demo Uno', active: true },
  { id: 'sup-s2', name: 'Residente Demo Dos', active: true },
  { id: 'sup-none', name: 'Residente Sin Obras', active: true },
];

const worker = (id: string, fullName: string, position: string) => ({
  id,
  fullName,
  alias: null,
  active: true,
  contractReceived: true,
  payLines: [
    { id: `l-${id}`, position, weeklyWageCents: null, siteName: 'Obra Demo Anáhuac', supervisorName: null },
  ],
});

function answer(path: string, options?: { method?: string; body?: unknown }) {
  if (path.startsWith('/sites')) return Promise.resolve(SITES);
  if (path.startsWith('/supervisors')) return Promise.resolve(SUPERVISORS);
  if (path.startsWith('/workers?')) {
    const params = new URLSearchParams(path.split('?')[1]);
    const items =
      params.get('siteId') === 's3'
        ? [worker('w1', 'Encargado Nuevo', 'Encargado'), worker('w-old', 'Encargado Demo', 'Encargado')]
        : [];
    return Promise.resolve({ items, total: items.length, page: 1, pageSize: 50 });
  }
  if (path === '/access-links' && options?.method === 'POST')
    return Promise.resolve({ link: { ...LINKS[0], id: 'new', holderName: 'Encargado Nuevo' }, token: 't' });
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
  it('has no typed name: the encargado is picked from the workers of his obra', async () => {
    const user = userEvent.setup();
    renderDialog();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(await screen.findByRole('combobox', { name: 'Encargado' })).toBeDisabled();

    await user.click(screen.getByRole('combobox', { name: 'Obra' }));
    await user.type(screen.getByPlaceholderText('Busca por obra o residente…'), 'anahuac');
    await user.click((await screen.findAllByRole('option'))[0]!);

    await user.click(screen.getByRole('combobox', { name: 'Encargado' }));
    await waitFor(() =>
      expect(apiFetch).toHaveBeenCalledWith(expect.stringMatching(/^\/workers\?.*siteId=s3/)),
    );
    await user.click(await screen.findByRole('option', { name: /Encargado Nuevo/ }));
    expect(screen.getByRole('combobox', { name: 'Encargado' })).toHaveTextContent('Encargado Nuevo');

    await user.click(screen.getByRole('button', { name: 'Crear link' }));
    await waitFor(() =>
      expect(apiFetch).toHaveBeenCalledWith('/access-links', {
        method: 'POST',
        body: { role: 'foreman', workerId: 'w1' },
      }),
    );
  });

  it('does not offer a second link to someone who already has one', async () => {
    const user = userEvent.setup();
    renderDialog();
    await user.click(await screen.findByRole('combobox', { name: 'Obra' }));
    await user.type(screen.getByPlaceholderText('Busca por obra o residente…'), 'anahuac');
    await user.click((await screen.findAllByRole('option'))[0]!);
    await user.click(screen.getByRole('combobox', { name: 'Encargado' }));

    const taken = await screen.findByRole('option', { name: /Encargado Demo/ });
    expect(taken).toHaveTextContent('Ya tiene link');
    expect(taken).toHaveAttribute('aria-disabled', 'true');
  });

  it('says which obras already have a link', async () => {
    const user = userEvent.setup();
    renderDialog();
    await user.click(await screen.findByRole('combobox', { name: 'Obra' }));
    const sur = await screen.findByRole('option', { name: /Obra Demo Sur/ });
    expect(sur).toHaveTextContent('Ya tiene link: Encargado Demo, Residente Demo Dos');
  });

  it('picks a residente from the catalog and shows the obras his link opens', async () => {
    const user = userEvent.setup();
    renderDialog();
    await user.click(await screen.findByRole('radio', { name: /Residente/ }));
    await user.click(screen.getByRole('combobox', { name: 'Residente' }));
    await user.type(screen.getByPlaceholderText('Busca por nombre…'), 'demo uno');
    const options = await screen.findAllByRole('option');
    expect(options).toHaveLength(1);
    expect(options[0]).toHaveTextContent('Obra Demo Anáhuac, Obra Demo Norte');
    await user.click(options[0]!);

    expect(screen.getByText(/Abre Obra Demo Anáhuac, Obra Demo Norte/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Crear link' }));
    await waitFor(() =>
      expect(apiFetch).toHaveBeenCalledWith('/access-links', {
        method: 'POST',
        body: { role: 'supervisor', supervisorId: 'sup-s1' },
      }),
    );
  });

  it('will not create a residente link that would open nothing', async () => {
    const user = userEvent.setup();
    renderDialog();
    await user.click(await screen.findByRole('radio', { name: /Residente/ }));
    await user.click(screen.getByRole('combobox', { name: 'Residente' }));
    await user.click(await screen.findByRole('option', { name: /Residente Sin Obras/ }));
    await user.click(screen.getByRole('button', { name: 'Crear link' }));

    expect(await screen.findByText('Ese residente no tiene obras con captura en celular.')).toBeInTheDocument();
    expect(apiFetch).not.toHaveBeenCalledWith('/access-links', expect.objectContaining({ method: 'POST' }));
  });
});
