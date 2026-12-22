import { createBrowserRouter, Navigate } from 'react-router';
import { AppShell } from './app-shell';
import { RequireAuth } from '@/features/auth/require-auth';
import { SignInPage } from '@/features/auth/sign-in-page';
import { WorkerCardPage } from '@/features/people/worker-card-page';
import { SitesPage } from '@/features/catalog/sites-page';
import { SupervisorsPage } from '@/features/catalog/supervisors-page';
import { WorkersPage } from '@/features/catalog/workers-page';
import { AttendancePage } from '@/features/attendance/attendance-page';
import { CheckInPage } from '@/features/check-in/check-in-page';
import { LinksPage } from '@/features/links/links-page';
import { AgreementsPage } from '@/features/agreements/agreements-page';
import { ReportsPage } from '@/features/reports/reports-page';
import { PrintPage } from '@/features/reports/print-page';
import { ExpensesPage } from '@/features/expenses/expenses-page';
import { WeeksPage } from '@/features/weeks/weeks-page';
import { WeekPayrollPage } from '@/features/weeks/week-payroll-page';
import { SaturdayPage } from '@/features/weeks/saturday-page';
import { NotFoundPage } from './not-found-page';

export const router = createBrowserRouter([
  { path: '/entrar', element: <SignInPage /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppShell />,
        children: [
          { index: true, element: <Navigate to="/asistencia" replace /> },
          { path: 'personas/:id', element: <WorkerCardPage /> },
          { path: 'obras', element: <SitesPage /> },
          { path: 'residentes', element: <SupervisorsPage /> },
          { path: 'trabajadores', element: <WorkersPage /> },
          { path: 'asistencia', element: <AttendancePage /> },
          { path: 'gastos', element: <ExpensesPage /> },
          { path: 'acuerdos', element: <AgreementsPage /> },
          { path: 'resumen', element: <ReportsPage /> },
          { path: 'semanas', element: <WeeksPage /> },
          { path: 'semanas/:id', element: <WeekPayrollPage /> },
          { path: 'semanas/:id/sabado', element: <SaturdayPage /> },
          { path: 'links', element: <LinksPage /> },
        ],
      },
      // Sprint 6: a report on its own, outside the app's frame, so only the report prints.
      { path: 'imprimir/:id/:type', element: <PrintPage /> },
    ],
  },
  // Sprint 3B: on-site capture, opened from a link with no password.
  { path: '/c/:token', element: <CheckInPage /> },
  { path: '*', element: <NotFoundPage /> },
]);
