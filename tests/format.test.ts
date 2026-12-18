import { describe, expect, it } from 'vitest';
import {
  formatCents,
  formatCentsAsPesos,
  formatDayValue,
  formatWeekRange,
} from '@/lib/format';

describe('money formatting', () => {
  it('shows cents as $1,234.56', () => {
    expect(formatCents(123_456)).toBe('$1,234.56');
  });

  it('keeps the awkward Excel totals readable', () => {
    // docs/spec.md: totals such as $2,127.27 appear in the current files.
    expect(formatCents(212_727)).toBe('$2,127.27');
  });

  it('rounds the pay envelope to the nearest peso (BR-15)', () => {
    expect(formatCentsAsPesos(212_727)).toBe('$2,127');
    expect(formatCentsAsPesos(212_777)).toBe('$2,128');
  });

  it('formats Juan from the reference example', () => {
    // docs/spec.md: $2,400 a week, a day worth $436.36.
    expect(formatCents(240_000)).toBe('$2,400.00');
    expect(formatCents(43_636)).toBe('$436.36');
  });
});

describe('day values (BR-01)', () => {
  it('writes a half day as ½', () => {
    expect(formatDayValue(0.5)).toBe('½');
    expect(formatDayValue(1)).toBe('1');
    expect(formatDayValue(0)).toBe('0');
  });
});

describe('week range', () => {
  it('reads Monday to Sunday in Mexican Spanish', () => {
    expect(formatWeekRange('2026-12-14T00:00:00')).toBe('Semana del 14 al 20 de diciembre de 2026');
  });

  it('spans two months', () => {
    expect(formatWeekRange('2026-12-28T00:00:00')).toBe(
      'Semana del 28 de diciembre al 3 de enero de 2027',
    );
  });
});
