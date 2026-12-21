/** Weeks run Monday to Sunday (BR-01). */

/// The Monday of the week a date falls in, as YYYY-MM-DD.
export function mondayOf(value: Date | string = new Date()): string {
  const date = typeof value === 'string' ? new Date(`${value}T00:00:00.000Z`) : value;
  const utc = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
  // getUTCDay: Sunday 0 … Saturday 6. Sunday belongs to the week that started six days earlier.
  const weekday = utc.getUTCDay();
  const offset = weekday === 0 ? 6 : weekday - 1;
  utc.setUTCDate(utc.getUTCDate() - offset);
  return utc.toISOString().slice(0, 10);
}

/// Monday 0 … Sunday 6, as the day columns in the Excel run (BR-01).
export const WEEKDAY_LABELS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const;
