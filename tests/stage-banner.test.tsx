import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const apiFetch = vi.fn();
vi.mock('@/lib/api-client', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api-client')>('@/lib/api-client');
  return { ...actual, apiFetch };
});

const { StageBanner } = await import('@/features/health/stage-banner');

const health = (stage: string) => ({
  status: 'ok',
  version: '0.1.0',
  environment: 'production',
  stage,
  database: 'up',
  user: null,
  timestamp: '2026-12-26T00:00:00.000Z',
});

function renderBanner() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <StageBanner />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  apiFetch.mockReset();
  document.title = 'Raya';
});

describe('the stage banner', () => {
  it('says the data is not real when the API serves staging, and marks the tab', async () => {
    apiFetch.mockResolvedValue(health('staging'));
    renderBanner();
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Ambiente de pruebas · los datos no son reales',
    );
    expect(document.title).toBe('[Pruebas] Raya');
  });

  it('shows nothing on production', async () => {
    apiFetch.mockResolvedValue(health('production'));
    renderBanner();
    await waitFor(() => expect(apiFetch).toHaveBeenCalledWith('/health'));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(document.title).toBe('Raya');
  });
});
