import { queryOptions, useQuery } from '@tanstack/react-query';
import { apiDownload, apiFetch } from '@/lib/api-client';
import type { ApiData } from '@/lib/api-types';

/** The printed reports of a week and its Excel (sprint 6). */

export type Report = ApiData<'/api/v1/weeks/{id}/reports/{type}', 'get'>;
export type ReportType = Report['type'];
export type ReportOf<T extends ReportType> = Extract<Report, { type: T }>;

export const REPORTS: Array<{ type: ReportType; title: string; description: string }> = [
  {
    type: 'summary',
    title: 'Resumen por residente',
    description: 'Número, obra y total de cada residente, sus acuerdos y el total general.',
  },
  {
    type: 'site-payroll',
    title: 'Nómina por obra',
    description: 'Cada persona con sus días, sueldo, conceptos y total; los gastos de la obra.',
  },
  {
    type: 'envelopes',
    title: 'Lista de sobres',
    description: 'El sobre de cada persona, los reembolsos aparte y el efectivo a retirar.',
  },
  {
    type: 'attendance',
    title: 'Asistencia para el residente',
    description: 'Días, movimientos, horas de entrada y salida y firmas, sin sueldos.',
  },
];

export const isReportType = (value: string | undefined): value is ReportType =>
  REPORTS.some((report) => report.type === value);

/// A printout is a snapshot, generated once and not refreshed under the reader. On screen, in the
/// Resumen tabs, the same figures follow what changes elsewhere, like every other table.
export const weekReportQuery = (weekId: string, type: ReportType, live = false) =>
  queryOptions({
    queryKey: ['weeks', weekId, 'report', type],
    queryFn: () => apiFetch<Report>(`/weeks/${weekId}/reports/${type}`),
    ...(live ? {} : { staleTime: Infinity, refetchOnWindowFocus: false }),
  });

export function useWeekReport(
  weekId: string | undefined,
  type: ReportType,
  { live = false }: { live?: boolean } = {},
) {
  return useQuery({ ...weekReportQuery(weekId ?? '', type, live), enabled: Boolean(weekId) });
}

/// Saves the week's workbook through a temporary link, the way a browser downloads a file.
export async function downloadWeekExcel(weekId: string, weekStart: string) {
  const blob = await apiDownload(`/weeks/${weekId}/export`);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `raya-semana-${weekStart}.xlsx`;
  link.click();
  URL.revokeObjectURL(url);
}
