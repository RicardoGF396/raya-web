import { forwardRef, useImperativeHandle } from 'react';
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

// jsdom cannot draw on a canvas. The page's flow is what is under test here; the canvas is a
// stand-in that "signs" when its button is pressed.
const SIGNED = 'data:image/png;base64,iVBORw0KGgo=';
vi.mock('@/features/check-in/signature-canvas', () => ({
  SignatureCanvas: forwardRef<unknown, { onChange?: (empty: boolean) => void }>(function FakeCanvas(
    { onChange },
    ref,
  ) {
    useImperativeHandle(ref, () => ({
      clear: () => onChange?.(true),
      isEmpty: () => false,
      toPng: async () => SIGNED,
    }));
    return (
      <button type="button" onClick={() => onChange?.(false)}>
        Simular firma
      </button>
    );
  }),
}));

const { ApiError } = await import('@/lib/api-client');
const { CheckInPage } = await import('@/features/check-in/check-in-page');

const TOKEN = 'A'.repeat(43);
const TODAY = {
  holderName: 'Encargado Ficticio',
  role: 'foreman',
  date: '2026-12-21',
  sites: [{ id: 'site-1', name: 'Obra Uno' }],
  site: { id: 'site-1', name: 'Obra Uno' },
  people: [
    {
      payLineId: 'line-juan',
      workerName: 'Juan Prueba',
      alias: null,
      position: 'Albañil',
      status: 'none',
      inAt: null,
      outAt: null,
      addedOnSite: false,
    },
    {
      payLineId: 'line-ana',
      workerName: 'Ana Ejemplo',
      alias: null,
      position: 'Peón',
      status: 'in',
      inAt: '2026-12-21T14:05:00.000Z',
      outAt: null,
      addedOnSite: false,
    },
    {
      payLineId: 'line-luis',
      workerName: 'Luis Ficticio',
      alias: null,
      position: 'Oficial',
      status: 'out',
      inAt: '2026-12-21T14:00:00.000Z',
      outAt: '2026-12-21T23:10:00.000Z',
      addedOnSite: true,
    },
  ],
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/c/${TOKEN}`]}>
        <Routes>
          <Route path="/c/:token" element={<CheckInPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  apiFetch.mockReset();
});

describe('on-site capture', () => {
  it('lists the day with each status, using the link token and no session', async () => {
    apiFetch.mockResolvedValue(TODAY);
    renderPage();

    expect(await screen.findByText('Obra Uno')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Juan Prueba: sin registro/ })).toBeEnabled();
    expect(
      screen.getByRole('button', { name: /Ana Ejemplo: dentro desde las 8:05/ }),
    ).toBeEnabled();
    // Signed out: nothing left to do today, so the row carries no control at all — it moves under
    // "Ya salieron" with the time it happened.
    expect(screen.queryByRole('button', { name: /Luis Ficticio/ })).not.toBeInTheDocument();
    expect(screen.getByText('Ya salieron (1)')).toBeInTheDocument();
    expect(screen.getByText('Luis Ficticio')).toBeInTheDocument();
    expect(screen.getByText(/Salió 17:10/)).toBeInTheDocument();
    expect(screen.getByText(/Agregado hoy/)).toBeInTheDocument();
    expect(apiFetch).toHaveBeenCalledWith('/check-in/today', { accessToken: TOKEN });
    // The link never shows money.
    expect(screen.queryByText(/\$/)).not.toBeInTheDocument();
  });

  it('says plainly when the link no longer works', async () => {
    apiFetch.mockRejectedValue(
      new ApiError(403, {
        code: 'link_inactive',
        message: 'Este enlace de captura está desactivado.',
      }),
    );
    renderPage();
    expect(await screen.findByText('Este link ya no funciona')).toBeInTheDocument();
    expect(screen.getByText('Pídele al administrador un link nuevo.')).toBeInTheDocument();
    expect(apiFetch).toHaveBeenCalledOnce();
  });

  it('signs somebody in and sends the signature for their pay line', async () => {
    apiFetch.mockImplementation(async (path: string) => {
      if (path === '/check-in/punch-in') {
        return {
          person: { ...TODAY.people[0], status: 'in', inAt: '2026-12-21T14:30:00.000Z' },
          dayValue: null,
          recorded: true,
        };
      }
      return TODAY;
    });
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: /Juan Prueba/ }));
    expect(screen.getByText('Firma de entrada')).toBeInTheDocument();
    const save = screen.getByRole('button', { name: 'Guardar firma' });
    expect(save).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Simular firma' }));
    await user.click(save);

    await waitFor(() =>
      expect(apiFetch).toHaveBeenCalledWith('/check-in/punch-in', {
        method: 'POST',
        accessToken: TOKEN,
        body: { siteId: 'site-1', payLineId: 'line-juan', signature: SIGNED },
      }),
    );
  });

  it('asks for the exit of somebody inside', async () => {
    apiFetch.mockResolvedValue(TODAY);
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: /Ana Ejemplo/ }));
    expect(screen.getByText('Firma de salida')).toBeInTheDocument();
  });

  it('keeps the signature and offers a retry when there is no signal', async () => {
    apiFetch.mockImplementation(async (path: string) => {
      if (path === '/check-in/punch-in')
        throw new ApiError(0, {
          code: 'network_error',
          message: 'No pudimos conectarnos con el servidor.',
        });
      return TODAY;
    });
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: /Juan Prueba/ }));
    await user.click(screen.getByRole('button', { name: 'Simular firma' }));
    await user.click(screen.getByRole('button', { name: 'Guardar firma' }));

    expect(await screen.findByText(/No hay conexión/)).toBeInTheDocument();
    const retry = screen.getByRole('button', { name: 'Reintentar' });
    await user.click(retry);
    expect(apiFetch.mock.calls.filter(([path]) => path === '/check-in/punch-in')).toHaveLength(2);
  });
});

describe('a link deactivated while the page is open', () => {
  it('turns into the dead-link screen instead of offering a retry', async () => {
    let dead = false;
    apiFetch.mockImplementation(async (path: string) => {
      if (path === '/check-in/punch-in') {
        dead = true;
        throw new ApiError(403, {
          code: 'link_inactive',
          message: 'Este enlace de captura está desactivado.',
        });
      }
      if (dead)
        throw new ApiError(403, {
          code: 'link_inactive',
          message: 'Este enlace de captura está desactivado.',
        });
      return TODAY;
    });
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: /Juan Prueba/ }));
    await user.click(screen.getByRole('button', { name: 'Simular firma' }));
    await user.click(screen.getByRole('button', { name: 'Guardar firma' }));

    expect(await screen.findByText('Este link ya no funciona')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reintentar' })).not.toBeInTheDocument();
  });
});
