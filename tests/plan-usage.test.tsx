import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const apiFetch = vi.fn();
vi.mock('@/lib/api-client', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api-client')>('@/lib/api-client');
  return { ...actual, apiFetch };
});

const { PlanUsage } = await import('@/features/usage/plan-usage');
const { formatBytes, usageTone } = await import('@/features/usage/use-usage');

const MB = 1024 * 1024;
const usage = (databaseMb: number) => ({
  plan: 'free',
  database: { usedBytes: databaseMb * MB, limitBytes: 500 * MB },
  storage: { usedBytes: 3 * MB, limitBytes: 1024 * MB, files: 40 },
  measuredAt: '2026-12-22T18:00:00.000Z',
});

function renderMeter() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <PlanUsage />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  apiFetch.mockReset();
});

describe('the plan space meter', () => {
  it('shows what the database and the files use of the free plan', async () => {
    apiFetch.mockResolvedValue(usage(13));
    renderMeter();
    expect(await screen.findByText('Espacio · Plan gratuito')).toBeInTheDocument();
    expect(screen.getByText('13 MB de 500 MB')).toBeInTheDocument();
    expect(screen.getByText('3 MB de 1 GB')).toBeInTheDocument();
    expect(screen.queryByText(/plan Pro/)).not.toBeInTheDocument();
  });

  it('warns when the plan is nearly full', async () => {
    apiFetch.mockResolvedValue(usage(470));
    renderMeter();
    expect(await screen.findByText(/Casi no queda espacio/)).toBeInTheDocument();
  });

  it('turns yellow at 70 % and red at 90 %', () => {
    expect(usageTone(0.5)).toBe('ok');
    expect(usageTone(0.7)).toBe('near');
    expect(usageTone(0.9)).toBe('full');
  });

  it('counts bytes like the Supabase dashboard', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1.5 * MB)).toBe('1.5 MB');
    expect(formatBytes(500 * MB)).toBe('500 MB');
  });
});
