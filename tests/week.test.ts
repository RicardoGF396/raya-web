import { describe, expect, it } from 'vitest';
import { mondayOf } from '@/lib/week';

describe('mondayOf', () => {
  // Weeks run Monday to Sunday (BR-01), and Sunday belongs to the week that started six days back.
  it('returns the Monday of the week a date falls in', () => {
    expect(mondayOf('2026-12-21')).toBe('2026-12-21');
    expect(mondayOf('2026-12-22')).toBe('2026-12-21');
    expect(mondayOf('2026-12-25')).toBe('2026-12-21');
    expect(mondayOf('2026-12-27')).toBe('2026-12-21');
  });

  it('puts Sunday at the end of its own week, not the start of the next', () => {
    expect(mondayOf('2026-12-27')).toBe('2026-12-21');
    expect(mondayOf('2026-12-28')).toBe('2026-12-28');
  });

  it('crosses a year end', () => {
    expect(mondayOf('2027-01-01')).toBe('2026-12-28');
  });
});

describe('this week, by default', () => {
  it('is still this week on Sunday evening in Mexico, when UTC is already on Monday', async () => {
    const { vi } = await import('vitest');
    vi.useFakeTimers();
    try {
      // Sunday 27 December, 21:00 in Mexico = Monday 28 December, 03:00 UTC.
      vi.setSystemTime(new Date('2026-12-28T03:00:00.000Z'));
      expect(mondayOf()).toBe('2026-12-21');
    } finally {
      vi.useRealTimers();
    }
  });
});
