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

const { ExpensesPage } = await import('@/features/expenses/expenses-page');
const { AgreementsPage } = await import('@/features/agreements/agreements-page');
const { PayItemDialog } = await import('@/features/weeks/pay-item-dialog');

/// Sprint 5. Fictional people, sites and amounts only.

const WEEK = {
  id: 'week-1',
  startsOn: '2026-12-21',
  endsOn: '2026-12-27',
  cutoffAt: '2026-12-25T18:00:00.000Z',
  status: 'open',
  pastCutoff: false,
};
const OVERVIEW = [{ week: WEEK, people: 3, payrollCents: 0, envelopesCents: 0, closedAt: null }];
const SITE = { id: 'site-1', name: 'Obra Uno', supervisor: { id: 'sup-1', name: 'Residente A' } };

const expense = (overrides: Record<string, unknown>) => ({
  id: 'e1',
  weekId: WEEK.id,
  referenceNumber: 'G-0001',
  category: 'material',
  description: null,
  amountCents: 100_000,
  paidBy: 'Residente A',
  paymentMethod: 'cash_reimbursement',
  status: 'pending',
  isLate: false,
  cancelledAt: null,
  cancelReason: null,
  createdAt: '2026-12-22T16:00:00.000Z',
  site: SITE,
  ...overrides,
});

function renderAt(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/gastos" element={<ExpensesPage />} />
          <Route path="/acuerdos" element={<AgreementsPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function choose(label: string, option: string) {
  const user = userEvent.setup();
  await user.click(await screen.findByRole('combobox', { name: label }));
  await user.click(await screen.findByRole('option', { name: option }));
}

beforeEach(() => {
  apiFetch.mockReset();
});

describe('expenses', () => {
  it('counts one paid by the company in the cost but not in the cash, and a cancelled one in neither', async () => {
    apiFetch.mockImplementation(async (path: string) => {
      if (path === '/weeks/overview') return OVERVIEW;
      if (path.startsWith('/expenses')) {
        return [
          expense({ id: 'e1', referenceNumber: 'G-0001', amountCents: 100_000 }),
          expense({
            id: 'e2',
            referenceNumber: 'G-0002',
            amountCents: 300_000,
            paymentMethod: 'company_paid',
          }),
          expense({
            id: 'e3',
            referenceNumber: 'G-0003',
            amountCents: 50_000,
            cancelledAt: '2026-12-22T17:00:00Z',
          }),
        ];
      }
      throw new Error(`unexpected ${path}`);
    });
    renderAt('/gastos');

    expect(await screen.findByText('G-0003')).toBeInTheDocument();
    // Metrics come first; a label can also be a cell further down.
    const metric = (label: string) => screen.getAllByText(label)[0]!.parentElement!;
    expect(within(metric('Total')).getByText('$4,000.00')).toBeInTheDocument();
    expect(within(metric('En efectivo')).getByText('$1,000.00')).toBeInTheDocument();
    expect(within(metric('Pagado por la empresa')).getByText('$3,000.00')).toBeInTheDocument();
    expect(screen.getByText('Cancelado')).toBeInTheDocument();
  });

  it('shows the folio in large type once saved, to write on the ticket', async () => {
    const user = userEvent.setup();
    apiFetch.mockImplementation(
      async (path: string, options?: { method?: string; body?: unknown }) => {
        if (path === '/weeks/overview') return OVERVIEW;
        if (path.startsWith('/sites'))
          return [{ ...SITE, address: null, active: true, signatureCapture: false }];
        if (path === '/expenses' && options?.method === 'POST') {
          return expense({
            referenceNumber: 'G-0042',
            amountCents: 125_050,
            paymentMethod: 'company_paid',
          });
        }
        if (path.startsWith('/expenses')) return [];
        throw new Error(`unexpected ${path}`);
      },
    );
    renderAt('/gastos');

    await user.click(await screen.findByRole('button', { name: 'Registrar gasto' }));
    await choose('Obra', 'Obra Uno');
    await choose('Categoría', 'Gasolina');
    await user.type(screen.getByLabelText('Monto'), '1,250.50');
    await user.type(screen.getByLabelText('Quién pagó'), 'Residente A');
    await choose('Forma de pago', 'Pagado por la empresa');
    expect(screen.getByText(/no al efectivo/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByLabelText('Folio')).toHaveTextContent('G-0042');
    expect(apiFetch).toHaveBeenCalledWith('/expenses', {
      method: 'POST',
      body: {
        siteId: 'site-1',
        category: 'fuel',
        amountCents: 125_050,
        paidBy: 'Residente A',
        paymentMethod: 'company_paid',
        description: null,
      },
    });
  });

  it('asks for every field before saving', async () => {
    const user = userEvent.setup();
    apiFetch.mockImplementation(async (path: string) =>
      path === '/weeks/overview' ? OVERVIEW : path.startsWith('/sites') ? [] : [],
    );
    renderAt('/gastos');
    await user.click(await screen.findByRole('button', { name: 'Registrar gasto' }));
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText('Elige la obra.')).toBeInTheDocument();
    expect(apiFetch).not.toHaveBeenCalledWith('/expenses', expect.anything());
  });
});

describe('agreements (BR-14)', () => {
  it('keeps a rejected one visible and out of what is paid', async () => {
    const agreement = (overrides: Record<string, unknown>) => ({
      id: 'a1',
      weekId: WEEK.id,
      description: 'Renta de andamio',
      amountCents: 80_000,
      beneficiary: null,
      status: 'approved',
      decidedBy: 'user-1',
      decidedAt: '2026-12-23T17:00:00Z',
      isLate: false,
      cancelledAt: null,
      cancelReason: null,
      createdAt: '2026-12-22T16:00:00Z',
      supervisor: { id: 'sup-1', name: 'Residente A' },
      ...overrides,
    });
    apiFetch.mockImplementation(async (path: string) => {
      if (path === '/weeks/overview') return OVERVIEW;
      if (path.startsWith('/agreements')) {
        return [
          agreement({}),
          agreement({
            id: 'a2',
            description: 'Comida de cuadrilla',
            amountCents: 20_000,
            status: 'rejected',
          }),
        ];
      }
      throw new Error(`unexpected ${path}`);
    });
    renderAt('/acuerdos');

    expect(await screen.findByText('Comida de cuadrilla')).toBeInTheDocument();
    expect(screen.getByText('Rechazado')).toBeInTheDocument();
    const metric = (label: string) => screen.getAllByText(label)[0]!.parentElement!;
    expect(within(metric('Autorizados')).getByText('$800.00')).toBeInTheDocument();
    expect(within(metric('Rechazados')).getByText('$200.00')).toBeInTheDocument();
  });
});

describe('a concept per person (BR-10)', () => {
  it('sends a shortage as a positive amount and says it subtracts', async () => {
    const user = userEvent.setup();
    apiFetch.mockImplementation(
      async (path: string, options?: { method?: string; body?: Record<string, unknown> }) => {
        if (path.startsWith('/sites')) return [];
        if (path === '/pay-items' && options?.method === 'POST') {
          return { id: 'p1', weekId: WEEK.id, ...options.body };
        }
        throw new Error(`unexpected ${path}`);
      },
    );
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const person = {
      workerId: 'w1',
      workerName: 'Juan Prueba',
      alias: null,
      totalCents: 0,
      envelopeCents: 0,
      lines: [
        {
          payLineId: 'line-1',
          position: 'Albañil',
          weeklyWageCents: 240_000,
          days: 5,
          wageCents: 0,
          overtimeCents: 0,
          payItemsCents: 0,
          adjustmentsCents: 0,
          totalCents: 0,
          sites: [
            {
              siteId: 'site-1',
              days: 5,
              wageCents: 0,
              overtimeCents: 0,
              payItemsCents: 0,
              adjustmentsCents: 0,
              totalCents: 0,
            },
          ],
        },
      ],
    };
    render(
      <QueryClientProvider client={client}>
        <PayItemDialog
          weekId={WEEK.id}
          person={person}
          siteNames={new Map([['site-1', 'Obra Uno']])}
          onClose={() => {}}
        />
      </QueryClientProvider>,
    );

    await choose('Concepto', 'Faltante');
    expect(screen.getByText('Se resta del sobre.')).toBeInTheDocument();
    // The only site worked this week is already chosen.
    expect(screen.getByRole('combobox', { name: 'Obra' })).toHaveTextContent('Obra Uno');
    await user.type(screen.getByLabelText('Monto'), '150');
    await user.type(screen.getByLabelText('Motivo'), 'Herramienta perdida');
    await user.click(screen.getByRole('button', { name: 'Agregar' }));

    await waitFor(() =>
      expect(apiFetch).toHaveBeenCalledWith('/pay-items', {
        method: 'POST',
        body: {
          weekId: WEEK.id,
          payLineId: 'line-1',
          siteId: 'site-1',
          type: 'shortage',
          amountCents: 15_000,
          reason: 'Herramienta perdida',
        },
      }),
    );
  });
});
