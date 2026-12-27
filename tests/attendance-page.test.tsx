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

const progressOf = (site: typeof SITE_A, overrides: object = {}) => ({
  site: { id: site.id, name: site.name, signatureCapture: false, supervisor: site.supervisor },
  people: 2,
  openPunches: 0,
  conflicts: 0,
  missingWage: 0,
  status: 'unreviewed',
  reviewedAt: null,
  ...overrides,
});
const PROGRESS = [progressOf(SITE_B), progressOf(SITE_A)];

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
    if (path.startsWith('/weeks/week-1/progress')) return PROGRESS;
    if (path.startsWith('/weeks/week-1/sites/') && path.endsWith('/review')) {
      return { reviewedAt: '2026-12-23T18:00:00.000Z' };
    }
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

  it('saves what was typed before moving to another site, instead of dropping it', async () => {
    routeApi();
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: /^Juan Prueba, Mar 22: 1 día$/ }));
    await user.keyboard('0');
    const list = screen.getByRole('navigation', { name: 'Obras' });
    await user.click(within(list).getByRole('button', { name: /Obra Dos/ }));

    await waitFor(() =>
      expect(apiFetch).toHaveBeenCalledWith('/weeks/week-1/attendance', {
        method: 'POST',
        body: { changes: [{ payLineId: 'line-juan', date: '2026-12-22', siteId: 'site-a', value: 0 }] },
      }),
    );
    await waitFor(() =>
      expect(apiFetch).toHaveBeenCalledWith('/weeks/week-1/attendance?siteId=site-b'),
    );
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

  it('marks today in the header, and no other day', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-24T18:00:00Z'));
    try {
      routeApi();
      renderPage();
      await screen.findByRole('button', { name: /^Juan Prueba, Lun 21/ });

      const [header] = screen.getAllByRole('rowgroup');
      const today = header?.querySelectorAll('[aria-current="date"]') ?? [];
      expect(today).toHaveLength(1);
      expect(today[0]).toHaveTextContent('24');
    } finally {
      vi.useRealTimers();
    }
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

  it('lists the week’s sites with what is left on each, the open one marked', async () => {
    routeApi();
    renderPage();
    const list = await screen.findByRole('navigation', { name: 'Obras' });
    const open = await within(list).findByRole('button', { current: true });
    expect(open).toHaveTextContent('Obra Uno');
    expect(open).toHaveTextContent('Sin revisar');
    // The week's progress is a donut that opens its detail.
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /0 de \d+ revisadas/ }));
    expect(await screen.findByText(/0 de \d+ obras revisadas esta semana/)).toBeInTheDocument();
  });

  it('filters the sites from a menu instead of tabs', async () => {
    routeApi();
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Filtrar las obras: Pendientes' }));
    await user.click(await screen.findByRole('menuitemradio', { name: 'Todas' }));
    expect(screen.getByRole('button', { name: 'Filtrar las obras: Todas' })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Pendientes' })).not.toBeInTheDocument();
  });

  it('marks the site as reviewed and moves to the next pending one', async () => {
    routeApi();
    const user = userEvent.setup();
    renderPage('/asistencia?semana=2026-12-21&obra=site-b');
    await user.click(await screen.findByRole('button', { name: /Revisada y siguiente/ }));
    await waitFor(() =>
      expect(apiFetch).toHaveBeenCalledWith('/weeks/week-1/sites/site-b/review', { method: 'POST' }),
    );
    const list = screen.getByRole('navigation', { name: 'Obras' });
    await waitFor(() =>
      expect(within(list).getByRole('button', { current: true })).toHaveTextContent('Obra Uno'),
    );
  });

  it('starts on the first site alphabetically when the link names none', async () => {
    routeApi();
    renderPage('/asistencia?semana=2026-12-21');
    const list = await screen.findByRole('navigation', { name: 'Obras' });
    await waitFor(() =>
      expect(within(list).getByRole('button', { current: true })).toHaveTextContent('Obra Dos'),
    );
    await waitFor(() =>
      expect(apiFetch).toHaveBeenCalledWith('/weeks/week-1/attendance?siteId=site-b'),
    );
  });
});
