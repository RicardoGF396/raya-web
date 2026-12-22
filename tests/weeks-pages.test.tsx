import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router';

const apiFetch = vi.fn();
vi.mock('@/lib/api-client', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api-client')>('@/lib/api-client');
  return { ...actual, apiFetch };
});

const { WeekPayrollPage } = await import('@/features/weeks/week-payroll-page');
const { SaturdayPage } = await import('@/features/weeks/saturday-page');
const { WeeksPage } = await import('@/features/weeks/weeks-page');

// Fictional people and sites only.
const WEEK_ID = 'week-1';
const week = (status: 'open' | 'closed') => ({
  id: WEEK_ID,
  startsOn: '2026-12-21',
  endsOn: '2026-12-27',
  cutoffAt: '2026-12-25T18:00:00.000Z',
  status,
  pastCutoff: true,
});

const PAYROLL = {
  week: week('open'),
  source: 'live',
  closedAt: null,
  closedBy: null,
  people: [
    {
      workerId: 'w1',
      workerName: 'Juan Prueba',
      alias: null,
      totalCents: 212_727,
      envelopeCents: 212_700,
      lines: [
        {
          payLineId: 'line-1',
          position: 'Albañil',
          weeklyWageCents: 240_000,
          days: 5.5,
          wageCents: 240_000,
          overtimeCents: 0,
          payItemsCents: 0,
          adjustmentsCents: -27_273,
          totalCents: 212_727,
          sites: [],
        },
      ],
    },
  ],
  sites: [
    {
      siteId: 'site-1',
      siteName: 'Obra Uno',
      supervisorId: null,
      supervisorName: 'Residente A',
      days: 5.5,
      wageCents: 240_000,
      overtimeCents: 0,
      payItemsCents: 0,
      adjustmentsCents: -27_273,
      payrollCents: 212_727,
      expensesCents: 0,
      cashExpensesCents: 0,
      costCents: 212_727,
    },
  ],
  totals: {
    payrollCents: 212_727,
    envelopesCents: 212_700,
    expensesCents: 0,
    cashExpensesCents: 0,
    cashToWithdrawCents: 212_700,
    approvedAgreementsCents: 0,
    pendingAgreementsCents: 0,
  },
  warnings: [],
};

const PENDING_EXIT = {
  code: 'pending_exit',
  count: 1,
  items: [
    {
      payLineId: 'line-1',
      workerId: 'w1',
      workerName: 'Juan Prueba',
      position: 'Albañil',
      siteId: 'site-1',
      siteName: 'Obra Uno',
      date: '2026-12-24',
      amountCents: null,
    },
  ],
};

function renderAt(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/semanas" element={<WeeksPage />} />
          <Route path="/semanas/:id" element={<WeekPayrollPage />} />
          <Route path="/semanas/:id/sabado" element={<SaturdayPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  apiFetch.mockReset();
});

describe('the weeks list', () => {
  it('shows each week as preliminary or closed, newest first, with its envelopes', async () => {
    apiFetch.mockResolvedValue([
      {
        week: { ...week('closed'), id: 'w-old', startsOn: '2026-12-14' },
        people: 18,
        payrollCents: 4_000_000,
        envelopesCents: 4_000_000,
        closedAt: '2026-12-19T19:00:00.000Z',
      },
      {
        week: week('open'),
        people: 20,
        payrollCents: 5_347_273,
        envelopesCents: 5_347_300,
        closedAt: null,
      },
    ]);
    renderAt('/semanas');

    // The table is there from the start, drawing its skeleton; wait for the weeks themselves.
    await screen.findByText('Preliminar');
    const rows = screen.getAllByRole('row').slice(1);
    expect(within(rows[0]!).getByText('Preliminar')).toBeInTheDocument();
    expect(within(rows[0]!).getByText('$53,473')).toBeInTheDocument();
    expect(within(rows[1]!).getByText('Cerrada')).toBeInTheDocument();
  });
});

describe('a week’s payroll', () => {
  it('says it is preliminary and shows the envelope rounded to the peso', async () => {
    apiFetch.mockImplementation(async (path: string) =>
      path.startsWith('/pay-items') ? [] : PAYROLL,
    );
    renderAt(`/semanas/${WEEK_ID}`);

    expect(await screen.findByText('Preliminar')).toBeInTheDocument();
    const row = screen
      .getAllByRole('row')
      .find((candidate) => within(candidate).queryByText('Juan Prueba'))!;
    expect(within(row).getByText('$2,127')).toBeInTheDocument();
    expect(within(row).getByText('-$272.73')).toBeInTheDocument();

    // What each site cost is a tab of its own, not a table further down the page.
    expect(screen.queryByText('Obra Uno')).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('tab', { name: 'Por obra' }));
    expect(await screen.findByText('Obra Uno')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Conceptos' })).toBeInTheDocument();
  });

  it('closes with nothing pending on one click', async () => {
    apiFetch.mockImplementation(async (path: string) =>
      path.endsWith('/close-check')
        ? { week: week('open'), pendings: [] }
        : path.endsWith('/close')
          ? {}
          : path.startsWith('/pay-items')
            ? []
            : PAYROLL,
    );
    const user = userEvent.setup();
    renderAt(`/semanas/${WEEK_ID}`);

    await user.click(await screen.findByRole('button', { name: 'Cerrar semana' }));
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText(/No hay pendientes/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Cerrar semana' }));

    await waitFor(() =>
      expect(apiFetch).toHaveBeenCalledWith(`/weeks/${WEEK_ID}/close`, {
        method: 'POST',
        body: {},
      }),
    );
  });

  it('lists the pendings and closes anyway only with a yes and a reason', async () => {
    apiFetch.mockImplementation(async (path: string) =>
      path.endsWith('/close-check')
        ? { week: week('open'), pendings: [PENDING_EXIT] }
        : path.endsWith('/close')
          ? {}
          : path.startsWith('/pay-items')
            ? []
            : PAYROLL,
    );
    const user = userEvent.setup();
    renderAt(`/semanas/${WEEK_ID}`);

    await user.click(await screen.findByRole('button', { name: 'Cerrar semana' }));
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText('1 entrada sin salida')).toBeInTheDocument();
    expect(within(dialog).getByText(/Juan Prueba · Albañil · Obra Uno/)).toBeInTheDocument();

    const submit = within(dialog).getByRole('button', { name: 'Cerrar con pendientes' });
    await user.click(submit);
    expect(
      within(dialog).getByText('Marca que quieres cerrar con pendientes.'),
    ).toBeInTheDocument();

    await user.click(within(dialog).getByRole('checkbox', { name: 'Cerrar de todos modos' }));
    await user.click(submit);
    expect(within(dialog).getByText('Escribe por qué cierras con pendientes.')).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText('Motivo'), 'Salida confirmada por teléfono');
    await user.click(submit);
    await waitFor(() =>
      expect(apiFetch).toHaveBeenCalledWith(`/weeks/${WEEK_ID}/close`, {
        method: 'POST',
        body: { confirm: true, reason: 'Salida confirmada por teléfono' },
      }),
    );
  });

  it('says it is closed and offers the Saturday list instead of closing', async () => {
    apiFetch.mockImplementation(async (path: string) =>
      path.startsWith('/pay-items')
        ? []
        : {
            ...PAYROLL,
            week: week('closed'),
            source: 'closure',
            closedAt: '2026-12-26T18:00:00.000Z',
          },
    );
    renderAt(`/semanas/${WEEK_ID}`);

    expect(await screen.findByText('Cerrada')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cerrar semana' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Confirmar el sábado' })).toHaveAttribute(
      'href',
      `/semanas/${WEEK_ID}/sabado`,
    );
  });
});

describe('Monday’s Saturday list (BR-08)', () => {
  const row = (payLineId: string, workerName: string, extra: object = {}) => ({
    payLineId,
    workerId: payLineId,
    workerName,
    alias: null,
    position: 'Albañil',
    siteId: 'site-1',
    siteName: 'Obra Uno',
    days: 0.5,
    signed: false,
    weeklyWageCents: 240_000,
    discountCents: 21_818,
    confirmed: false,
    ...extra,
  });
  const LIST = {
    week: week('closed'),
    saturday: '2026-12-26',
    nextWeek: null,
    editable: true,
    rows: [row('line-juan', 'Juan Prueba'), row('line-ana', 'Ana Ejemplo', { signed: true })],
  };

  it('discounts whoever is ticked, and never a signed Saturday', async () => {
    apiFetch.mockImplementation(async (path: string) =>
      path.endsWith('/confirm-saturday') ? LIST : LIST,
    );
    const user = userEvent.setup();
    renderAt(`/semanas/${WEEK_ID}/sabado`);

    const juan = await screen.findByRole('checkbox', { name: 'Juan Prueba faltó el sábado' });
    expect(screen.getByRole('checkbox', { name: 'Ana Ejemplo faltó el sábado' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(screen.getByText('Firmó')).toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();
    await user.click(juan);
    expect(screen.getByText(/1 persona · -\$218\.18 en la semana siguiente/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Guardar' }));

    await waitFor(() =>
      expect(apiFetch).toHaveBeenCalledWith(`/weeks/${WEEK_ID}/confirm-saturday`, {
        method: 'POST',
        body: { absentPayLineIds: ['line-juan'] },
      }),
    );
  });

  it('waits for the week to close first', async () => {
    const { ApiError } = await import('@/lib/api-client');
    apiFetch.mockRejectedValue(
      new ApiError(422, { code: 'week_not_closed', message: 'Primero cierra la semana.' }),
    );
    renderAt(`/semanas/${WEEK_ID}/sabado`);
    expect(
      await screen.findByText('El sábado se confirma después de cerrar la semana.'),
    ).toBeInTheDocument();
  });
});
