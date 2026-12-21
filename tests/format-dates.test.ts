// Node re-reads TZ on assignment. Mexico is where the bug showed: a date-only string parsed as
// UTC midnight is still the previous evening there.
process.env.TZ = 'America/Mexico_City';

import { describe, expect, it } from 'vitest';
import { formatDate, formatShortDate, formatWeekday, formatWeekRange } from '@/lib/format';

describe('dates without a time, read in Mexico', () => {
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
