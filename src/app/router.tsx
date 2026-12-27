import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';
import { RequireAuth } from '@/features/auth/require-auth';
import { PageLoader } from '@/components/page-loader';
import { NotFoundPage } from './not-found-page';
import { queryClient } from './query-client';
import { prefetchScreen, SCREENS } from './screens';

/// Each screen's code loads on its own, the first time it opens (or its link is pointed at).
const lazyPage =
  <T,>(load: () => Promise<T>, pick: (module: T) => React.ComponentType) =>
  () =>
    load().then((module) => ({ Component: pick(module) }));

/// An admin screen: its code and its first reads start together, as soon as navigation does. The
/// reads are not awaited, so the screen opens at once and shows its own loading state.
function screen(path: string): RouteObject {
  const { load } = SCREENS[`/${path}`]!;
  return {
    path,
    lazy: load,
    loader: ({ request }) => {
      prefetchScreen(queryClient, request.url);
      return null;
    },
    // Changing the week or the site inside a screen is the screen's own business.
    shouldRevalidate: ({ currentUrl, nextUrl }) => currentUrl.pathname !== nextUrl.pathname,
  };
}

const fallback = <PageLoader className="min-h-dvh" />;

export const router = createBrowserRouter([
  {
    path: '/entrar',
    hydrateFallbackElement: fallback,
    lazy: lazyPage(
      () => import('@/features/auth/sign-in-page'),
      (m) => m.SignInPage,
    ),
  },
  {
    element: <RequireAuth />,
    hydrateFallbackElement: fallback,
    children: [
      {
        // The admin frame (sidebar, search, a person's drawer) is code the phone capture never needs.
        lazy: lazyPage(
          () => import('./app-shell'),
          (m) => m.AppShell,
        ),
        children: [
          { index: true, element: <Navigate to="/asistencia" replace /> },
          {
            path: 'personas/:id',
            lazy: lazyPage(
              () => import('@/features/people/worker-card-page'),
              (m) => m.WorkerCardPage,
            ),
          },
          screen('obras'),
          screen('residentes'),
          screen('trabajadores'),
          screen('asistencia'),
          screen('gastos'),
          screen('acuerdos'),
          screen('resumen'),
          screen('semanas'),
          {
            path: 'semanas/:id',
            lazy: lazyPage(
              () => import('@/features/weeks/week-payroll-page'),
              (m) => m.WeekPayrollPage,
            ),
          },
          {
            path: 'semanas/:id/sabado',
            lazy: lazyPage(
              () => import('@/features/weeks/saturday-page'),
              (m) => m.SaturdayPage,
            ),
          },
          screen('links'),
        ],
      },
      // Sprint 6: a report on its own, outside the app's frame, so only the report prints.
      {
        path: 'imprimir/:id/:type',
        lazy: lazyPage(
          () => import('@/features/reports/print-page'),
          (m) => m.PrintPage,
        ),
      },
    ],
  },
  // Sprint 3B: on-site capture, opened from a link with no password. On a phone, so it carries
  // none of the admin screens' code.
  {
    path: '/c/:token',
    hydrateFallbackElement: fallback,
    lazy: lazyPage(
      () => import('@/features/check-in/check-in-page'),
      (m) => m.CheckInPage,
    ),
  },
  { path: '*', element: <NotFoundPage /> },
]);
