/** Weeks run Monday to Sunday (BR-01). */

/// The Monday of the week a date falls in, as YYYY-MM-DD. With no date, this week on the client's
/// clock — not UTC's, which on a Sunday evening in Mexico is already next week.
export function mondayOf(value: Date | string = todayInMexico()): string {
  const date = typeof value === 'string' ? new Date(`${value}T00:00:00.000Z`) : value;
  const utc = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  // getUTCDay: Sunday 0 … Saturday 6. Sunday belongs to the week that started six days earlier.
  const weekday = utc.getUTCDay();
  const offset = weekday === 0 ? 6 : weekday - 1;
  utc.setUTCDate(utc.getUTCDate() - offset);
  return utc.toISOString().slice(0, 10);
}

/// Monday 0 … Sunday 6, as the day columns in the Excel run (BR-01).
export const WEEKDAY_LABELS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const;

/** Central Mexico, where the weeks are worked and the cutoff is read (BR-07). */
export const BUSINESS_TIME_ZONE = 'America/Mexico_City';

/// Today's date on the client's clock, as YYYY-MM-DD. Not UTC: on Sunday evening in Mexico it is
/// already Monday in UTC, and the week shown would jump ahead by one.
export function todayInMexico(now: Date = new Date()): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: BUSINESS_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/// The Monday `weeks` weeks before or after the given Monday.
export function shiftWeek(monday: string, weeks: number): string {
  const date = new Date(`${monday}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + weeks * 7);
  return date.toISOString().slice(0, 10);
}

/// The date `days` days after a YYYY-MM-DD date, in the same form.
export function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/// The Mondays of the weeks that touch a month, so a week across two months shows in both.
export function weeksOfMonth(year: number, month: number): string[] {
  const first = `${year}-${String(month + 1).padStart(2, '0')}-01`;
  const last = new Date(Date.UTC(year, month + 1, 0)).toISOString().slice(0, 10);
  const mondays: string[] = [];
  for (let monday = mondayOf(first); monday <= last; monday = shiftWeek(monday, 1)) {
    mondays.push(monday);
  }
  return mondays;
}
