import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router';
import { TooltipProvider } from 'rgf-ds';

const apiFetch = vi.fn();
vi.mock('@/lib/api-client', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api-client')>('@/lib/api-client');
  return { ...actual, apiFetch };
});

const { ApiError } = await import('@/lib/api-client');
const { AttendancePage } = await import('@/features/attendance/attendance-page');

const WEEK = { id: 'week-1', startsOn: '2026-12-21', endsOn: '2026-12-27', cutoffAt: '2026-12-25T18:00:00.000Z', status: 'open', pastCutoff: false };
const DATES = ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27'];
const DEFAULTS = [1, 1, 1, 1, 1, 0.5, 0];
const SITE_A = { id: 'site-a', name: 'Obra Uno', address: null, active: true, signatureCapture: false, supervisor: { id: 'sup-1', name: 'Luis Ramírez' } };
const SITE_B = { id: 'site-b', name: 'Obra Dos', address: null, active: true, signatureCapture: false, supervisor: { id: 'sup-1', name: 'Luis Ramírez' } };

const cells = (values: Array<number | null>, overrides: Record<number, object> = {}) =>
  DATES.map((date, index) => ({
    date,
    value: values[index] ?? null,
    overtimeCents: 0,
    source: values[index] === null ? null : 'paper',
    late: false,
    assignedHere: true,
    elsewhere: [],
    punchIn: null,
    punchOut: null,
    addedOnSite: false,
    conflict: false,
    ...overrides[index],
  }));

const MATRIX = {
  week: WEEK,
  site: { id: SITE_A.id, name: SITE_A.name, signatureCapture: false },
  dates: DATES,
  rows: [
    {
      payLineId: 'line-juan', workerId: 'w1', workerName: 'Juan Prueba', alias: null, position: 'Albañil', active: true,
      weeklyWageCents: 240_000, cells: cells(DEFAULTS), days: 5.5, overtimeCents: 0, payCents: 240_000,
    },
    {
      // Moved here on Wednesday from Obra Dos: Monday and Tuesday belong to the other site (BR-05).
      payLineId: 'line-ana', workerId: 'w2', workerName: 'Ana Ejemplo', alias: null, position: 'Peón', active: true,
      weeklyWageCents: 165_000,
      cells: cells([null, null, 1, 1, 1, 0.5, 0], {
        0: { assignedHere: false, elsewhere: [{ siteId: SITE_B.id, siteName: 'Obra Dos', value: 1 }] },
        1: { assignedHere: false, elsewhere: [{ siteId: SITE_B.id, siteName: 'Obra Dos', value: 1 }] },
      }),
      days: 3.5, overtimeCents: 0, payCents: 105_000,
    },
  ],
};

function routeApi(overrides: { week?: unknown; save?: () => Promise<unknown> } = {}) {
  apiFetch.mockImplementation(async (path: string, options?: { method?: string }) => {
    if (path.startsWith('/sites')) return [SITE_A, SITE_B];
    if (path.startsWith('/supervisors')) return [{ id: 'sup-1', name: 'Luis Ramírez', active: true }];
    if (path.startsWith('/weeks?date=')) return 'week' in overrides ? overrides.week : WEEK;
    if (path === '/weeks' && options?.method === 'POST') return { week: WEEK, created: true, defaultDays: 84 };
    if (path.startsWith('/weeks/week-1/attendance') && options?.method === 'POST') {
      return overrides.save ? overrides.save() : { saved: 1, unchanged: 0, late: false };
    }
    if (path.startsWith('/weeks/week-1/attendance')) return MATRIX;
    throw new Error(`Unexpected request: ${path}`);
  });
}

function renderPage(url = '/asistencia?semana=2026-12-21&obra=site-a') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <MemoryRouter initialEntries={[url]}>
          <Routes>
            <Route path="/asistencia" element={<AttendancePage />} />
          </Routes>
        </MemoryRouter>
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

const cell = (name: RegExp) => screen.getByRole('button', { name });

// Braces matter: a function returned from beforeEach is run as its cleanup, and mockReset returns
// the mock itself — which would then be called with no arguments after every test.
beforeEach(() => {
  apiFetch.mockReset();
});

describe('Asistencia', () => {
  it('marks an absence with the 0 key and saves only that day', async () => {
    routeApi();
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: /^Juan Prueba, Mar 22: 1 día$/ }));
    // The click itself cycled the day to ½; the key then sets it outright.
    await user.keyboard('0');

    expect(cell(/^Juan Prueba, Mar 22: 0 día, sin guardar$/)).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('1 cambio sin guardar');

    await user.click(within(screen.getByRole('status')).getByRole('button', { name: /Guardar/ }));

    await waitFor(() =>
      expect(apiFetch).toHaveBeenCalledWith('/weeks/week-1/attendance', {
        method: 'POST',
        body: { changes: [{ payLineId: 'line-juan', date: '2026-12-22', siteId: 'site-a', value: 0 }] },
      }),
    );
    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument());
  });

  it('moves with the arrows and leaves the days spent at another site alone (BR-05)', async () => {
    routeApi();
    const user = userEvent.setup();
    renderPage();

    const juanMonday = await screen.findByRole('button', { name: /^Juan Prueba, Lun 21: 1 día$/ });
    juanMonday.focus();
    await user.keyboard('{ArrowDown}');

    const anaMonday = cell(/^Ana Ejemplo, Lun 21: en Obra Dos$/);
    expect(anaMonday).toHaveFocus();
    expect(anaMonday).toHaveAttribute('aria-disabled', 'true');

    await user.keyboard('0');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('keeps one tab stop for the whole grid', async () => {
    routeApi();
    renderPage();
    await screen.findByRole('button', { name: /^Juan Prueba, Lun 21/ });

    const days = screen.getAllByRole('button', { name: /, (Lun|Mar|Mié|Jue|Vie|Sáb|Dom) \d+:/ });
    expect(days.filter((day) => day.tabIndex === 0)).toHaveLength(1);
  });

  it('points at the day a BR-03 refusal names', async () => {
    routeApi({
      save: () =>
        Promise.reject(
          new ApiError(422, {
            code: 'day_value_exceeded',
            message: 'Juan Prueba sumaría 2 días el 2026-12-26 entre sus obras; el máximo es 1 (BR-03).',
            details: [{ payLineId: 'line-juan', date: '2026-12-26', total: 2 }],
          }),
        ),
    });
    const user = userEvent.setup();
    renderPage();

    const saturday = await screen.findByRole('button', { name: /^Juan Prueba, Sáb 26: ½ día$/ });
    saturday.focus();
    await user.keyboard('1');
    await user.keyboard('{Meta>}s{/Meta}');

    await waitFor(() => expect(cell(/^Juan Prueba, Sáb 26: 1 día, sin guardar$/).className).toMatch(/ring-destructive/));
    // Nothing is lost: the edit is still there to fix.
    expect(screen.getByRole('status')).toHaveTextContent('1 cambio sin guardar');
  });

  it('offers to open a week nobody has opened, and never opens one by itself', async () => {
    routeApi({ week: null });
    const user = userEvent.setup();
    renderPage();

    const open = await screen.findByRole('button', { name: /Abrir semana/ });
    expect(apiFetch).not.toHaveBeenCalledWith('/weeks', expect.objectContaining({ method: 'POST' }));

    await user.click(open);
    await waitFor(() =>
      expect(apiFetch).toHaveBeenCalledWith('/weeks', { method: 'POST', body: { date: '2026-12-21' } }),
    );
  });

  it('shows the site’s name in the picker, not its id', async () => {
    routeApi();
    renderPage();
    const picker = await screen.findByRole('combobox', { name: 'Obra' });
    await waitFor(() => expect(picker).toHaveTextContent('Obra Uno'));
    expect(picker).not.toHaveTextContent('site-a');
  });

  it('starts on the first site alphabetically when the link names none', async () => {
    routeApi();
    renderPage('/asistencia?semana=2026-12-21');
    const picker = await screen.findByRole('combobox', { name: 'Obra' });
    await waitFor(() => expect(picker).toHaveTextContent('Obra Dos'));
    await waitFor(() =>
      expect(apiFetch).toHaveBeenCalledWith('/weeks/week-1/attendance?siteId=site-b'),
    );
  });
});
