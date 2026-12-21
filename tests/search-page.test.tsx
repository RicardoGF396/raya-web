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

const { SearchPage } = await import('@/features/people/search-page');

const HIT = {
  id: 'worker-1',
  fullName: 'Juan Pérez',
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

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <SearchPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  apiFetch.mockReset();
  apiFetch.mockResolvedValue([HIT]);
});

describe('SearchPage', () => {
  // The spec's acceptance case: "juan per" finds Juan Pérez with his site.
  it('finds somebody by a piece of their name and shows where they are', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByRole('searchbox'), 'juan per');

    await waitFor(() => expect(screen.getByText('Juan Pérez')).toBeInTheDocument());
    expect(screen.getByText(/Obra Uno/)).toBeInTheDocument();
    expect(screen.getByText(/Luis Ramírez/)).toBeInTheDocument();
    expect(screen.getByText(/\$2,500\.00/)).toBeInTheDocument();
  });

  it('asks the API with the term the person typed', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByRole('searchbox'), 'perez');

    await waitFor(() =>
      expect(apiFetch).toHaveBeenCalledWith('/api/v1/workers/search?q=perez'),
    );
  });

  it('does not search on a single letter', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByRole('searchbox'), 'j');

    await waitFor(() => expect(apiFetch).not.toHaveBeenCalled());
  });

  it('says so when nobody matches', async () => {
    apiFetch.mockResolvedValue([]);
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByRole('searchbox'), 'zzzz');

    await waitFor(() =>
      expect(screen.getByText('Nadie coincide con esa búsqueda.')).toBeInTheDocument(),
    );
  });

  // `/` is the shortcut the spec asks for, and it must not fire while somebody is typing one.
  it('puts the cursor in the box when / is pressed outside a field', async () => {
    const user = userEvent.setup();
    renderPage();

    const box = screen.getByRole('searchbox');
    box.blur();
    expect(box).not.toHaveFocus();

    await user.keyboard('/');
    expect(box).toHaveFocus();
  });

  it('lets a slash be typed into the box itself', async () => {
    const user = userEvent.setup();
    renderPage();

    const box = screen.getByRole('searchbox');
    await user.click(box);
    await user.keyboard('a/b');

    expect(box).toHaveValue('a/b');
  });

  it('shows the API’s own message when the search fails', async () => {
    const { ApiError } = await import('@/lib/api-client');
    apiFetch.mockRejectedValue(
      new ApiError(500, { code: 'internal', message: 'Algo falló de nuestro lado.' }),
    );

    const user = userEvent.setup();
    renderPage();
    await user.type(screen.getByRole('searchbox'), 'juan');

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Algo falló de nuestro lado.'),
    );
  });
});
