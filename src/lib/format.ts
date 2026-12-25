/** Money and dates as Normis reads them: $1,234.56 and Mexican Spanish dates. */

const LOCALE = 'es-MX';

const money = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: 'MXN',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const moneyWhole = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: 'MXN',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

/** Amounts travel as integer cents (BR-15) and are only formatted at the edge. */
export function formatCents(cents: number): string {
  return money.format(cents / 100);
}

/** The pay envelope is rounded to the nearest peso (BR-15). */
export function formatCentsAsPesos(cents: number): string {
  return moneyWhole.format(Math.round(cents / 100));
}

/** Day values are 1, ½ or 0 (BR-01). */
export function formatDayValue(value: number): string {
  if (value === 0.5) return '½';
  return String(value);
}

const longDate = new Intl.DateTimeFormat(LOCALE, { dateStyle: 'long' });
const shortDate = new Intl.DateTimeFormat(LOCALE, {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});
const weekday = new Intl.DateTimeFormat(LOCALE, { weekday: 'short' });
const time = new Intl.DateTimeFormat(LOCALE, { hour: '2-digit', minute: '2-digit' });

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * A date without a time ("2026-12-21") is a calendar day, not an instant. `new Date()` would read it
 * as midnight UTC, which in Mexico is still the evening before — so the 21st would show as the 20th.
 * It is built at local midnight instead. Full timestamps are instants and are read as they are.
 */
function toDate(value: Date | string): Date {
  if (value instanceof Date) return value;
  const day = DATE_ONLY.exec(value);
  if (day) return new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3]));
  return new Date(value);
}

export function formatDate(value: Date | string): string {
  return longDate.format(toDate(value));
}

export function formatShortDate(value: Date | string): string {
  return shortDate.format(toDate(value));
}

export function formatWeekday(value: Date | string): string {
  return weekday.format(toDate(value));
}

export function formatTime(value: Date | string): string {
  return time.format(toDate(value));
}

/** "Semana del 14 al 20 de diciembre de 2026" (BR-01: Monday to Sunday). */
/// A week in a list of weeks: "Lun 1 – Dom 7 dic", or "Lun 29 dic – Dom 4 ene" across months.
export function formatWeekSpan(mondayValue: Date | string): string {
  const monday = toDate(mondayValue);
  const sunday = new Date(monday);
  sunday.setDate(sunday.getDate() + 6);
  const month = (date: Date) =>
    new Intl.DateTimeFormat(LOCALE, { month: 'short' }).format(date).replace('.', '');
  return monday.getMonth() === sunday.getMonth()
    ? `Lun ${monday.getDate()} – Dom ${sunday.getDate()} ${month(sunday)}`
    : `Lun ${monday.getDate()} ${month(monday)} – Dom ${sunday.getDate()} ${month(sunday)}`;
}

export function formatWeekRange(mondayValue: Date | string): string {
  const monday = toDate(mondayValue);
  const sunday = new Date(monday);
  sunday.setDate(sunday.getDate() + 6);

  const sameMonth = monday.getMonth() === sunday.getMonth();
  const monthYear = new Intl.DateTimeFormat(LOCALE, { month: 'long', year: 'numeric' }).format(
    sunday,
  );

  if (sameMonth) {
    return `Semana del ${monday.getDate()} al ${sunday.getDate()} de ${monthYear}`;
  }
  const fromMonth = new Intl.DateTimeFormat(LOCALE, { month: 'long' }).format(monday);
  return `Semana del ${monday.getDate()} de ${fromMonth} al ${sunday.getDate()} de ${monthYear}`;
}

const clock = new Intl.DateTimeFormat(LOCALE, {
  hour: 'numeric',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'America/Mexico_City',
});

/**
 * The time of a signature, "8:05" — always on the site's clock, central Mexico. A phone set to
 * another zone, or Normis travelling, must still read the hour the person signed on site.
 */
export function formatClock(instant: Date | string): string {
  const parts = clock.formatToParts(typeof instant === 'string' ? new Date(instant) : instant);
  const part = (type: string) => parts.find((candidate) => candidate.type === type)?.value ?? '';
  // es-MX pads the 24-hour clock ("08:05"); the site reads it as "8:05".
  return `${Number(part('hour'))}:${part('minute')}`;
}
