import { createBrowserRouter, Navigate } from 'react-router';
import { AppShell } from './app-shell';
import { RequireAuth } from '@/features/auth/require-auth';
import { SignInPage } from '@/features/auth/sign-in-page';
import { PlaceholderPage } from '@/features/placeholder/placeholder-page';
import { SearchPage } from '@/features/people/search-page';
import { WorkerCardPage } from '@/features/people/worker-card-page';
import { CatalogPage } from '@/features/catalog/catalog-page';
import { NotFoundPage } from './not-found-page';
import { t } from '@/i18n';

export const router = createBrowserRouter([
  { path: '/entrar', element: <SignInPage /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppShell />,
        children: [
          { index: true, element: <Navigate to="/buscar" replace /> },
          { path: 'buscar', element: <SearchPage /> },
          { path: 'personas/:id', element: <WorkerCardPage /> },
          { path: 'catalogos', element: <CatalogPage /> },
          { path: 'asistencia', element: <PlaceholderPage title={t('nav.attendance')} /> },
          { path: 'gastos', element: <PlaceholderPage title={t('nav.expenses')} /> },
          { path: 'resumen', element: <PlaceholderPage title={t('nav.summary')} /> },
          { path: 'semanas', element: <PlaceholderPage title={t('nav.weeks')} /> },
          { path: 'links', element: <PlaceholderPage title={t('nav.links')} /> },
        ],
      },
    ],
  },
  // Sprint 3B: on-site capture, opened from a link with no password.
  { path: '*', element: <NotFoundPage /> },
]);
