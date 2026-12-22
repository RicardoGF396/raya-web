import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';

const apiFetch = vi.fn();
vi.mock('@/lib/api-client', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api-client')>('@/lib/api-client');
  return { ...actual, apiFetch };
});

const { LinksPage } = await import('@/features/links/links-page');

/// Capture links shown again. Fictional people, sites and tokens only.

const TOKEN = 'a'.repeat(43);
const NEW_TOKEN = 'b'.repeat(43);
const link = (overrides: Record<string, unknown>) => ({
  id: 'l1',
  holderName: 'Encargado Demo',
  role: 'foreman',
  active: true,
  lastUsedAt: null,
  createdAt: '2026-12-21T15:00:00.000Z',
  sites: [{ id: 's1', name: 'Obra Demo' }],
  viewable: true,
  ...overrides,
});

function renderPage(links: unknown[]) {
  apiFetch.mockImplementation(async (path: string, init?: { method?: string }) => {
    if (path === '/access-links') return links;
    if (path === '/access-links/l1/token') return { token: TOKEN };
    if (path === '/access-links/l1/regenerate' && init?.method === 'POST') {
      return { link: link({}), token: NEW_TOKEN };
    }
    // The new-link dialog's sites, not under test here.
    if (path.startsWith('/sites')) return [];
    throw new Error(`Unexpected request: ${path}`);
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <LinksPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  apiFetch.mockReset();
});

describe('a capture link already sent', () => {
  it('opens again from its name, ready to copy or send', async () => {
    const user = userEvent.setup();
    renderPage([link({})]);

    await user.click(await screen.findByRole('button', { name: 'Encargado Demo' }));
    const field = await screen.findByRole('textbox', { name: 'Link de captura' });
    expect(field).toHaveValue(`${window.location.origin}/c/${TOKEN}`);
    expect(screen.getByRole('link', { name: /WhatsApp/ })).toBeInTheDocument();
  });

  it('made before links were stored offers to regenerate, and then shows the new one', async () => {
    const user = userEvent.setup();
    renderPage([link({ viewable: false })]);

    await user.click(await screen.findByRole('button', { name: 'Encargado Demo' }));
    expect(screen.getByText(/deja de funcionar de inmediato/)).toBeInTheDocument();
    expect(apiFetch).not.toHaveBeenCalledWith('/access-links/l1/token');

    await user.click(screen.getByRole('button', { name: /Regenerar link/ }));
    expect(await screen.findByRole('textbox', { name: 'Link de captura' })).toHaveValue(
      `${window.location.origin}/c/${NEW_TOKEN}`,
    );
    expect(apiFetch).toHaveBeenCalledWith('/access-links/l1/regenerate', { method: 'POST' });
  });
});
