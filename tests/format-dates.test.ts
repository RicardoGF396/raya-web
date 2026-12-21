import { describe, expect, it } from 'vitest';
import { formatDate, formatShortDate, formatWeekday, formatWeekRange } from '@/lib/format';

// The suite runs in America/Mexico_City (vite.config.ts): a date-only string parsed as UTC midnight
// is still the previous evening there, which is where this bug showed.
describe('dates without a time, read in Mexico', () => {
  it('run in Mexico, or none of this proves anything', () => {
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe('America/Mexico_City');
  });

  it('keep their own day', () => {
    expect(formatDate('2026-12-21')).toBe('21 de diciembre de 2026');
    expect(formatShortDate('2026-12-21')).toBe('21/12/2026');
  });

  it('keep their own weekday', () => {
    expect(formatWeekday('2026-12-21')).toMatch(/^lun/);
  });

  it('give the week its own Monday to Sunday', () => {
    expect(formatWeekRange('2026-12-21')).toBe('Semana del 21 al 27 de diciembre de 2026');
    expect(formatWeekRange('2026-12-28')).toBe('Semana del 28 de diciembre al 3 de enero de 2027');
  });

  it('leave full timestamps alone', () => {
    // 18:00 UTC is noon in Mexico, the cutoff (BR-07): still the 25th.
    expect(formatDate('2026-12-25T18:00:00.000Z')).toBe('25 de diciembre de 2026');
  });
});

describe('today, in Mexico', () => {
  it('is still today in the evening, when UTC has moved on to tomorrow', async () => {
    const { todayInMexico } = await import('@/lib/week');
    // 21:00 on Monday 21 December in Mexico is 03:00 on Tuesday the 22nd in UTC.
    expect(todayInMexico(new Date('2026-12-22T03:00:00.000Z'))).toBe('2026-12-21');
  });
});
