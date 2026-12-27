import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient } from '@tanstack/react-query';

/**
 * A screen's first reads start before it opens (pointing at its link, or navigating to it), and
 * they are the same reads the screen makes, so it finds them in the cache. Fictional data only.
 */

const apiFetch = vi.fn();
vi.mock('@/lib/api-client', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api-client')>('@/lib/api-client');
  return { ...actual, apiFetch };
});
const getSession = vi.fn();
vi.mock('@/lib/supabase', () => ({ supabase: { auth: { getSession } } }));

const { prefetchScreen } = await import('@/app/screens');
const { expensesQuery } = await import('@/features/expenses/use-expenses');
const { attendanceMatrixQuery } = await import('@/features/attendance/use-attendance');

const week = (id: string, startsOn: string) => ({
  week: { id, startsOn, endsOn: startsOn, cutoffAt: '', status: 'open', pastCutoff: false },
  people: 0,
  payrollCents: 0,
  envelopesCents: 0,
  closedAt: null,
});
const OVERVIEW = [week('week-new', '2099-01-05'), week('week-old', '2020-01-06')];
const SITES = [
  { id: 'site-z', name: 'Zacatecas', supervisor: { id: 'sup-1', name: 'Residente A' } },
  { id: 'site-a', name: 'Álamos', supervisor: { id: 'sup-2', name: 'Residente B' } },
  { id: 'site-b', name: 'Bosques', supervisor: { id: 'sup-1', name: 'Residente A' } },
];

function respond(path: string) {
  if (path === '/weeks/overview') return OVERVIEW;
  if (path.startsWith('/weeks?date=')) return { id: 'week-now', startsOn: path.slice(12) };
  if (path.startsWith('/sites')) return SITES;
  return [];
}

/// Every read the prefetch has started has landed.
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

let client: QueryClient;
beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
  apiFetch.mockReset();
  apiFetch.mockImplementation(async (path: string) => respond(path));
  getSession.mockResolvedValue({ data: { session: { access_token: 'fictional' } } });
});

const paths = () => apiFetch.mock.calls.map(([path]) => path as string).sort();

describe('prefetching a screen', () => {
  it('Gastos: reads the weeks, then the expenses of the week the screen will show', async () => {
    prefetchScreen(client, '/gastos');
    await settle();

    expect(paths()).toEqual(['/expenses?weekId=week-new', '/weeks/overview']);
    expect(client.getQueryData(expensesQuery('week-new').queryKey)).toEqual([]);
  });

  it('follows the week in the address, as the screen does', async () => {
    prefetchScreen(client, '/acuerdos?semana=week-old');
    await settle();

    expect(paths()).toContain('/agreements?weekId=week-old');
  });

  it('Asistencia: the grid of the first site in Spanish order, beside the list of sites', async () => {
    prefetchScreen(client, '/asistencia?semana=2026-12-23');
    await settle();

    expect(paths()).toEqual([
      '/sites?includeInactive=false',
      '/supervisors?includeInactive=false',
      '/weeks/overview',
      '/weeks/week-now/attendance?siteId=site-a',
      '/weeks/week-now/progress',
      '/weeks?date=2026-12-21',
    ]);
    expect(client.getQueryState(attendanceMatrixQuery('week-now', 'site-a').queryKey)?.status).toBe(
      'success',
    );
  });

  it('Asistencia for one residente: that residente’s first site and progress', async () => {
    prefetchScreen(client, '/asistencia?semana=2026-12-23&residente=sup-1');
    await settle();

    expect(paths()).toContain('/weeks/week-now/attendance?siteId=site-b');
    expect(paths()).toContain('/weeks/week-now/progress?supervisorId=sup-1');
  });

  it('asks nothing again while what it has is fresh', async () => {
    prefetchScreen(client, '/gastos');
    await settle();
    apiFetch.mockClear();

    prefetchScreen(client, '/gastos');
    await settle();
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it('asks nothing without a session, since the API would refuse it', async () => {
    getSession.mockResolvedValue({ data: { session: null } });
    prefetchScreen(client, '/obras');
    await settle();

    expect(apiFetch).not.toHaveBeenCalled();
  });

  it('never throws when a read fails: the screen reads it again', async () => {
    apiFetch.mockRejectedValue(new Error('offline'));
    expect(() => prefetchScreen(client, '/semanas')).not.toThrow();
    await settle();
  });
});
