import { formatCents, formatShortDate } from '@/lib/format';
import type { Pending } from './use-weeks';

/** What each closing check means to Normis, and the detail of each of its items (sprint 4). */

const TITLES: Record<Pending['code'], (count: number) => string> = {
  before_cutoff: () => 'Todavía no pasa el corte del viernes a las 12:00',
  pending_exit: (count) => (count === 1 ? '1 entrada sin salida' : `${count} entradas sin salida`),
  conflict: (count) =>
    count === 1
      ? '1 día firmado en dos obras que pasaría de 1'
      : `${count} días firmados en dos obras que pasarían de 1`,
  missing_wage: (count) =>
    count === 1 ? '1 puesto sin sueldo autorizado' : `${count} puestos sin sueldo autorizado`,
  site_without_attendance: (count) =>
    count === 1 ? '1 obra sin asistencia capturada' : `${count} obras sin asistencia capturada`,
  expenses_pending: (count) =>
    count === 1 ? '1 gasto sin revisar' : `${count} gastos sin revisar`,
  agreements_pending: (count) =>
    count === 1 ? '1 acuerdo sin decidir' : `${count} acuerdos sin decidir`,
  negative_envelope: (count) =>
    count === 1 ? '1 sobre en negativo' : `${count} sobres en negativo`,
};

export function pendingTitle(pending: Pending): string {
  return TITLES[pending.code](pending.count);
}

/// One line per item: who, where and when, as far as the check knows.
export function pendingItemLabel(item: Pending['items'][number]): string {
  return [
    item.workerName,
    item.position,
    item.siteName,
    item.date ? formatShortDate(item.date) : null,
    item.amountCents !== null ? formatCents(item.amountCents) : null,
  ]
    .filter(Boolean)
    .join(' · ');
}
