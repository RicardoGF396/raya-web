import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router';

const apiFetch = vi.fn();
vi.mock('@/lib/api-client', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api-client')>('@/lib/api-client');
  return { ...actual, apiFetch };
});

const { SearchPalette } = await import('@/features/people/search-palette');

/// Deliberately a name that does NOT contain the typed term: the API matches by trigram.
const HIT = {
  id: 'worker-1',
  fullName: 'Juan Prueba',
  alias: null,
  active: true,
  payLines: [
    {
      id: 'pay-line-1',
      position: 'Albañil',
      weeklyWageCents: 250000,
      siteName: 'Obra Uno',
      supervisorName: 'Luis Ramírez',
    },
  ],
};

function renderPalette() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/asistencia']}>
        <Routes>
          <Route path="/asistencia" element={<SearchPalette open onOpenChange={() => {}} />} />
          <Route path="/personas/:id" element={<p>Ficha de la persona</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  apiFetch.mockReset();
  apiFetch.mockResolvedValue([HIT]);
});

describe('SearchPalette', () => {
  it('shows what the API returned, even when the name does not contain the term', async () => {
    const user = userEvent.setup();
    renderPalette();

    await user.type(screen.getByPlaceholderText('Nombre del trabajador…'), 'juan per');

    // The whole point of the trigram search: "juan per" has to find "Juan Prueba". The list
    // filtering on the client would drop it, so this fails if `shouldFilter` is ever turned back on.
    await waitFor(() => expect(screen.getByText('Juan Prueba')).toBeInTheDocument());
  });

  it('asks the API for the term that was typed', async () => {
    const user = userEvent.setup();
    renderPalette();

    await user.type(screen.getByPlaceholderText('Nombre del trabajador…'), 'perez');

    await waitFor(() => expect(apiFetch).toHaveBeenCalled());
    const paths = apiFetch.mock.calls.map((call) => String(call[0]));
    expect(paths.some((path) => path.includes('perez'))).toBe(true);
  });

  it('does not search on a single letter', async () => {
    const user = userEvent.setup();
    renderPalette();

    await user.type(screen.getByPlaceholderText('Nombre del trabajador…'), 'j');

    expect(await screen.findByText(/al menos dos letras/i)).toBeInTheDocument();
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it('opens the person it was asked for', async () => {
    const user = userEvent.setup();
    renderPalette();

    await user.type(screen.getByPlaceholderText('Nombre del trabajador…'), 'juan');
    await user.click(await screen.findByText('Juan Prueba'));

    await waitFor(() => expect(screen.getByText('Ficha de la persona')).toBeInTheDocument());
  });

  it('says so when nobody matches', async () => {
    apiFetch.mockResolvedValue([]);
    const user = userEvent.setup();
    renderPalette();

    await user.type(screen.getByPlaceholderText('Nombre del trabajador…'), 'zzzz');

    expect(await screen.findByText(/nadie coincide/i)).toBeInTheDocument();
  });
});
