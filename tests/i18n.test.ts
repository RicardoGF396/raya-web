import { describe, expect, it } from 'vitest';
import { t, messages } from '@/i18n';

describe('i18n', () => {
  it('resolves a dotted path', () => {
    expect(t('nav.attendance')).toBe('Asistencia');
  });

  it('returns the key when a string is missing, so the gap is visible', () => {
    expect(t('nav.missing')).toBe('nav.missing');
  });

  it('keeps the whole sidebar translated', () => {
    expect(Object.keys(messages.nav)).toEqual([
      'search',
      'attendance',
      'expenses',
      'summary',
      'weeks',
      'links',
      'catalog',
    ]);
  });
});
