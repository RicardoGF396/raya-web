import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router';

const apiFetch = vi.fn();
const apiDownload = vi.fn();
vi.mock('@/lib/api-client', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api-client')>('@/lib/api-client');
  return { ...actual, apiFetch, apiDownload };
});

const { ReportsPage } = await import('@/features/reports/reports-page');
const { PrintPage } = await import('@/features/reports/print-page');

/// Sprint 6. Fictional supervisors, sites and people only.

const WEEK = {
  id: 'week-1',
  startsOn: '2026-12-21',
  endsOn: '2026-12-27',
  cutoffAt: '2026-12-25T18:00:00.000Z',
  status: 'open',
  pastCutoff: true,
};
const HEADER = {
  week: WEEK,
  source: 'live',
  closedAt: null,
  generatedAt: '2026-12-26T18:30:00.000Z',
};

function renderAt(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/resumen" element={<ReportsPage />} />
          <Route path="/imprimir/:id/:type" element={<PrintPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  apiFetch.mockReset();
  apiDownload.mockReset();
});

describe('the Resumen screen', () => {
  it('opens each report for printing and downloads the week’s Excel', async () => {
    const user = userEvent.setup();
    apiFetch.mockResolvedValue([
      { week: WEEK, people: 2, payrollCents: 0, envelopesCents: 0, closedAt: null },
    ]);
    apiDownload.mockResolvedValue(new Blob(['xlsx']));
    URL.createObjectURL = vi.fn(() => 'blob:raya');
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    renderAt('/resumen');

    const summary = await screen.findByRole('link', { name: /Resumen por residente/ });
    expect(summary).toHaveAttribute('href', '/imprimir/week-1/summary');
    expect(summary).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('link', { name: /Lista de sobres/ })).toHaveAttribute(
      'href',
      '/imprimir/week-1/envelopes',
    );

    await user.click(screen.getByRole('button', { name: 'Descargar Excel' }));
    await waitFor(() => expect(apiDownload).toHaveBeenCalledWith('/weeks/week-1/export'));
    expect(click).toHaveBeenCalled();
    click.mockRestore();
  });
});

describe('a printed report', () => {
  it('summarises each supervisor like the sheet, marked preliminary, with agreements and the total', async () => {
    apiFetch.mockResolvedValue({
      type: 'summary',
      ...HEADER,
      supervisors: [
        {
          supervisorId: 'sup-a',
          supervisorName: 'Residente A',
          sites: [
            { number: 1, siteId: 's1', siteName: 'Obra Alfa', costCents: 250_050 },
            { number: 2, siteId: 's2', siteName: 'Obra Zeta', costCents: 500_000 },
          ],
          sitesCents: 750_050,
          agreements: [
            {
              agreementId: 'a1',
              supervisorId: 'sup-a',
              supervisorName: 'Residente A',
              description: 'Comida de cuadrilla',
              beneficiary: null,
              amountCents: 20_000,
              status: 'rejected',
            },
          ],
          approvedAgreementsCents: 0,
          totalCents: 750_050,
        },
      ],
      totalCents: 750_050,
    });
    renderAt('/imprimir/week-1/summary');

    expect(
      await screen.findByRole('heading', { name: 'Resumen · Residente A' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Preliminar')).toBeInTheDocument();
    expect(screen.getByText(/Generado el/)).toBeInTheDocument();
    expect(screen.getByText('Rechazado')).toBeInTheDocument();
    const total = screen.getByText('Total general').parentElement!;
    expect(within(total).getByText('$7,500.50')).toBeInTheDocument();
    expect(apiFetch).toHaveBeenCalledWith('/weeks/week-1/reports/summary');
  });

  it('adds envelopes and reimbursements up to the cash to withdraw, and warns if the payroll disagrees', async () => {
    const report = {
      type: 'envelopes',
      ...HEADER,
      envelopes: [
        {
          workerId: 'w1',
          workerName: 'Ana Ejemplo',
          alias: null,
          siteId: 's1',
          siteName: 'Obra Uno',
          envelopeCents: 212_700,
        },
      ],
      reimbursements: [{ paidBy: 'Residente A', amountCents: 45_050, expenses: 2 }],
      envelopesCents: 212_700,
      reimbursementsCents: 45_050,
      cashToWithdrawCents: 257_750,
      payrollCashToWithdrawCents: 257_750,
    };
    apiFetch.mockResolvedValue(report);
    const { unmount } = renderAt('/imprimir/week-1/envelopes');

    const cash = (await screen.findByText('Efectivo a retirar')).parentElement!;
    expect(within(cash).getByText('$2,577.50')).toBeInTheDocument();
    expect(screen.getByText('Reembolsos (sobre aparte)')).toBeInTheDocument();
    expect(screen.queryByText(/Revisa antes de retirar/)).not.toBeInTheDocument();
    unmount();

    apiFetch.mockResolvedValue({ ...report, payrollCashToWithdrawCents: 257_700 });
    renderAt('/imprimir/week-1/envelopes');
    expect(await screen.findByText(/Revisa antes de retirar/)).toBeInTheDocument();
  });

  it('refuses a report that does not exist', () => {
    renderAt('/imprimir/week-1/nope');
    expect(screen.getByText('Ese reporte no existe.')).toBeInTheDocument();
    expect(apiFetch).not.toHaveBeenCalled();
  });
});
