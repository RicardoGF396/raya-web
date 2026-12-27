import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';

const apiFetch = vi.fn();
vi.mock('@/lib/api-client', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api-client')>('@/lib/api-client');
  return { ...actual, apiFetch };
});

const { PositionPicker } = await import('@/features/catalog/position-picker');

/// The puesto picker, which is also where the catalog of puestos is kept. Fictional data only.

const POSITIONS = [
  { id: 'p1', name: 'Albañil', people: 3, payLines: 4 },
  { id: 'p2', name: 'Peón', people: 2, payLines: 2 },
  { id: 'p3', name: 'Velador', people: 0, payLines: 0 },
];

function Harness({ initial = '' }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <PositionPicker value={value} onChange={setValue} />
      <output aria-label="Elegido">{value}</output>
    </>
  );
}

/// Opens the picker and waits for its search field to take focus. Base UI moves focus into the
/// popover a moment after the click resolves, so typing straight away sent the first letter to the
/// trigger: "peon" became "eon", which is not an exact match and kept the create row.
async function openPicker(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('combobox'));
  const search = await screen.findByPlaceholderText('Busca o escribe un puesto nuevo…');
  await waitFor(() => expect(search).toHaveFocus());
}

function renderPicker(initial?: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <Harness initial={initial} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  apiFetch.mockReset();
  apiFetch.mockImplementation(
    async (path: string, options?: { method?: string; body?: { name: string } }) => {
      if (path === '/positions' && options?.method === 'POST') {
        return { id: 'p9', name: options.body!.name, people: 0, payLines: 0 };
      }
      if (path.startsWith('/positions/') && options?.method === 'PATCH') {
        return { ...POSITIONS[0], name: options.body!.name };
      }
      if (path.startsWith('/positions/') && options?.method === 'DELETE') return { deleted: true };
      if (path === '/positions') return POSITIONS;
      throw new Error(`Unexpected request: ${path}`);
    },
  );
});

describe('the puesto picker', () => {
  it('finds a puesto without its accent and picks it', async () => {
    const user = userEvent.setup();
    renderPicker();
    await openPicker(user);
    await user.keyboard('albanil');
    await user.click(await screen.findByRole('option', { name: /Albañil/ }));
    expect(screen.getByLabelText('Elegido')).toHaveTextContent('Albañil');
  });

  it('creates what was typed when no puesto is called that', async () => {
    const user = userEvent.setup();
    renderPicker();
    await openPicker(user);
    await user.keyboard('Carpintero');
    await user.click(await screen.findByRole('option', { name: /Crear “Carpintero”/ }));
    expect(apiFetch).toHaveBeenCalledWith('/positions', {
      method: 'POST',
      body: { name: 'Carpintero' },
    });
    await waitFor(() => expect(screen.getByLabelText('Elegido')).toHaveTextContent('Carpintero'));
  });

  it('does not offer to create one that only differs in accents', async () => {
    const user = userEvent.setup();
    renderPicker();
    await openPicker(user);
    await user.keyboard('peon');
    expect(screen.getByPlaceholderText('Busca o escribe un puesto nuevo…')).toHaveValue('peon');
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(1));
    expect(screen.getByRole('option')).toHaveTextContent('Peón');
  });

  it('renames a puesto in its row, and the choice follows it', async () => {
    const user = userEvent.setup();
    renderPicker('Albañil');
    await user.click(screen.getByRole('combobox'));
    await user.click(await screen.findByRole('button', { name: 'Renombrar Albañil' }));
    const field = screen.getByRole('textbox', { name: 'Nuevo nombre de Albañil' });
    await user.clear(field);
    await user.type(field, 'Oficial albañil{Enter}');
    expect(apiFetch).toHaveBeenCalledWith('/positions/p1', {
      method: 'PATCH',
      body: { name: 'Oficial albañil' },
    });
    await waitFor(() =>
      expect(screen.getByLabelText('Elegido')).toHaveTextContent('Oficial albañil'),
    );
  });

  it('deletes a puesto nobody has, after asking', async () => {
    const user = userEvent.setup();
    renderPicker();
    await user.click(screen.getByRole('combobox'));
    await user.click(await screen.findByRole('button', { name: 'Eliminar Velador' }));
    await user.click(screen.getByRole('button', { name: 'Eliminar' }));
    expect(apiFetch).toHaveBeenCalledWith('/positions/p3', { method: 'DELETE' });
  });

  it('will not delete one somebody has, and says why', async () => {
    const user = userEvent.setup();
    renderPicker();
    await user.click(screen.getByRole('combobox'));
    const tool = await screen.findByRole('button', { name: /No se puede eliminar: 4 personas/ });
    await user.click(tool);
    expect(screen.queryByRole('group', { name: /Eliminar Albañil/ })).not.toBeInTheDocument();
    expect(apiFetch).not.toHaveBeenCalledWith('/positions/p1', { method: 'DELETE' });
  });
});
