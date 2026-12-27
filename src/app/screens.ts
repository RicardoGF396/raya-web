import type { QueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { mondayOf, todayInMexico } from '@/lib/week';
import { sitesQuery, supervisorsQuery } from '@/features/catalog/use-catalog';
import { workerListQuery } from '@/features/catalog/use-worker-list';
import {
  attendanceMatrixQuery,
  siteProgressQuery,
  weekQuery,
} from '@/features/attendance/use-attendance';
import {
  ALL_SUPERVISORS,
  pickSite,
  visibleSites,
} from '@/features/attendance/attendance-selection';
import { weekSummariesQuery } from '@/features/weeks/use-weeks';
import { pickWeek } from '@/features/weeks/use-selected-week';
import { expensesQuery } from '@/features/expenses/use-expenses';
import { agreementsQuery } from '@/features/agreements/use-agreements';
import { weekReportQuery, isReportType } from '@/features/reports/use-reports';
import { accessLinksQuery } from '@/features/links/use-links';

/**
 * Each admin screen's code and first data, so both can be on their way before the screen opens:
 * when the pointer reaches its link, and on navigation alongside the screen's code. The screens
 * read the same queries (`queryOptions`), so what is fetched here is what they find in the cache.
 */

/// The week, as the list screens pick it from `?semana=`, and the reads that wait on it.
async function withSelectedWeek(
  queryClient: QueryClient,
  params: URLSearchParams,
  then: (weekId: string) => Promise<void>,
) {
  const weeks = await queryClient.fetchQuery(weekSummariesQuery());
  const selected = pickWeek(weeks, params.get('semana'));
  if (selected) await then(selected.week.id);
}

async function prefetchAttendance(queryClient: QueryClient, params: URLSearchParams) {
  const monday = mondayOf(params.get('semana') ?? todayInMexico());
  const supervisorId = params.get('residente') ?? ALL_SUPERVISORS;
  void queryClient.prefetchQuery(weekSummariesQuery());
  void queryClient.prefetchQuery(supervisorsQuery());
  // The grid needs both the week and the site, so those two go out together.
  const [week, sites] = await Promise.all([
    queryClient.fetchQuery(weekQuery(monday)),
    queryClient.fetchQuery(sitesQuery()),
  ]);
  if (!week) return;
  const site = pickSite(visibleSites(sites, supervisorId), params.get('obra'));
  await Promise.all([
    queryClient.prefetchQuery(
      siteProgressQuery(week.id, supervisorId === ALL_SUPERVISORS ? null : supervisorId),
    ),
    site ? queryClient.prefetchQuery(attendanceMatrixQuery(week.id, site.id)) : null,
  ]);
}

type Prefetch = (queryClient: QueryClient, params: URLSearchParams) => Promise<unknown>;

export interface Screen {
  /// The screen's code, in its own chunk. Calling it twice loads it once.
  load: () => Promise<{ Component: React.ComponentType }>;
  /// The reads the screen starts with.
  prefetch?: Prefetch;
}

export const SCREENS: Record<string, Screen> = {
  '/asistencia': {
    load: () =>
      import('@/features/attendance/attendance-page').then((m) => ({
        Component: m.AttendancePage,
      })),
    prefetch: prefetchAttendance,
  },
  '/gastos': {
    load: () =>
      import('@/features/expenses/expenses-page').then((m) => ({ Component: m.ExpensesPage })),
    prefetch: (queryClient, params) =>
      withSelectedWeek(queryClient, params, (weekId) =>
        queryClient.prefetchQuery(expensesQuery(weekId)),
      ),
  },
  '/acuerdos': {
    load: () =>
      import('@/features/agreements/agreements-page').then((m) => ({
        Component: m.AgreementsPage,
      })),
    prefetch: (queryClient, params) =>
      withSelectedWeek(queryClient, params, (weekId) =>
        queryClient.prefetchQuery(agreementsQuery(weekId)),
      ),
  },
  '/resumen': {
    load: () =>
      import('@/features/reports/reports-page').then((m) => ({ Component: m.ReportsPage })),
    prefetch: (queryClient, params) =>
      withSelectedWeek(queryClient, params, (weekId) => {
        const tab = params.get('vista') ?? undefined;
        return queryClient.prefetchQuery(
          weekReportQuery(weekId, isReportType(tab) ? tab : 'summary', true),
        );
      }),
  },
  '/obras': {
    load: () => import('@/features/catalog/sites-page').then((m) => ({ Component: m.SitesPage })),
    prefetch: (queryClient) =>
      Promise.all([
        queryClient.prefetchQuery(sitesQuery(true)),
        queryClient.prefetchQuery(supervisorsQuery()),
      ]),
  },
  '/residentes': {
    load: () =>
      import('@/features/catalog/supervisors-page').then((m) => ({
        Component: m.SupervisorsPage,
      })),
    prefetch: (queryClient) => queryClient.prefetchQuery(supervisorsQuery(true)),
  },
  '/trabajadores': {
    load: () =>
      import('@/features/catalog/workers-page').then((m) => ({ Component: m.WorkersPage })),
    // The first page of the active people, as the table opens with no search and no filter.
    prefetch: (queryClient) =>
      Promise.all([
        queryClient.prefetchQuery(
          workerListQuery({ page: 1, pageSize: 50, q: '', status: 'active', missingWage: false }),
        ),
        queryClient.prefetchQuery(sitesQuery()),
        queryClient.prefetchQuery(supervisorsQuery()),
      ]),
  },
  '/semanas': {
    load: () => import('@/features/weeks/weeks-page').then((m) => ({ Component: m.WeeksPage })),
    prefetch: (queryClient) => queryClient.prefetchQuery(weekSummariesQuery()),
  },
  '/links': {
    load: () => import('@/features/links/links-page').then((m) => ({ Component: m.LinksPage })),
    prefetch: (queryClient) => queryClient.prefetchQuery(accessLinksQuery()),
  },
};

/**
 * Starts a screen's code and data. Never throws and never waits for the caller: a failed read is
 * simply read again by the screen. Without a session nothing is asked, since it would only be
 * refused.
 */
export function prefetchScreen(queryClient: QueryClient, url: string): void {
  const { pathname, searchParams } = new URL(url, 'http://raya.local');
  const screen = SCREENS[pathname];
  if (!screen) return;
  void screen.load().catch(() => undefined);
  if (!screen.prefetch) return;
  const prefetch = screen.prefetch;
  void supabase.auth
    .getSession()
    .then(({ data }) => (data.session ? prefetch(queryClient, searchParams) : undefined))
    .catch(() => undefined);
}
