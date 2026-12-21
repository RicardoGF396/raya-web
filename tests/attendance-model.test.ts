import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  buildChanges,
  cellKey,
  dayValueForKey,
  defaultDayValue,
  isEditable,
  isException,
  nextDayValue,
  rowDays,
  violatingCells,
  type PendingDay,
} from '@/features/attendance/matrix-model';
import type { AttendanceChange, MatrixCell, MatrixRow, Week } from '@/features/attendance/use-attendance';

const DATES = ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27'];

const cell = (date: string, value: number | null, extra: Partial<MatrixCell> = {}): MatrixCell => ({
  date,
  value,
  overtimeCents: 0,
  source: value === null ? null : 'paper',
  late: false,
  assignedHere: true,
  elsewhere: [],
  punchIn: null,
  punchOut: null,
  addedOnSite: false,
  conflict: false,
  ...extra,
});

const row = (values: Array<number | null>, extra: Partial<MatrixRow> = {}): MatrixRow => ({
  payLineId: 'line',
  workerId: 'worker',
  workerName: 'Juan Prueba',
  alias: null,
  position: 'Albañil',
  active: true,
  weeklyWageCents: 240_000,
  cells: DATES.map((date, index) => cell(date, values[index] ?? null)),
  days: 0,
  overtimeCents: 0,
  payCents: null,
  ...extra,
});

describe('types read from the OpenAPI document', () => {
  it('are concrete, not never — a never would let every use compile unchecked', () => {
    expectTypeOf<MatrixRow['workerName']>().toEqualTypeOf<string>();
    expectTypeOf<MatrixCell['value']>().toEqualTypeOf<number | null>();
    expectTypeOf<Week['status']>().toEqualTypeOf<'open' | 'closed'>();
    expectTypeOf<AttendanceChange['value']>().toEqualTypeOf<1 | 0.5 | 0>();
  });
});

describe('day values', () => {
  it('default to BR-01', () => {
    expect(DATES.map((_, index) => defaultDayValue(index))).toEqual([1, 1, 1, 1, 1, 0.5, 0]);
  });

  it('walk round 1, ½, 0 on each click, starting an empty day at its default', () => {
    expect(nextDayValue(1, 0)).toBe(0.5);
    expect(nextDayValue(0.5, 0)).toBe(0);
    expect(nextDayValue(0, 0)).toBe(1);
    expect(nextDayValue(null, 2)).toBe(1);
    expect(nextDayValue(null, 5)).toBe(0.5);
  });

  it('take the keys 1, 5 and 0, and nothing else', () => {
    expect(['1', '5', '0'].map(dayValueForKey)).toEqual([1, 0.5, 0]);
    expect(['2', 'a', ' '].map(dayValueForKey)).toEqual([null, null, null]);
  });

  it('stand out only where they differ from the default', () => {
    expect(isException(1, 0)).toBe(false);
    expect(isException(0, 0)).toBe(true); // a missed weekday
    expect(isException(0.5, 5)).toBe(false); // Saturday's half
    expect(isException(1, 5)).toBe(true); // a full Saturday
    expect(isException(null, 0)).toBe(false);
  });
});

describe('which days can be edited here', () => {
  const open = { weekClosed: false, addedByHand: false };

  it('are the days the history places the person at this site (BR-05)', () => {
    expect(isEditable(cell(DATES[0]!, 1), open)).toBe(true);
    expect(isEditable(cell(DATES[0]!, null, { assignedHere: false }), open)).toBe(false);
  });

  it('include a day recorded here, so it can be corrected where it was entered', () => {
    expect(isEditable(cell(DATES[0]!, 1, { assignedHere: false }), open)).toBe(true);
  });

  it('include every day for someone added by hand', () => {
    expect(isEditable(cell(DATES[0]!, null, { assignedHere: false }), { ...open, addedByHand: true })).toBe(true);
  });

  it('are none in a closed week (BR-09)', () => {
    expect(isEditable(cell(DATES[0]!, 1), { ...open, weekClosed: true })).toBe(false);
  });
});

describe('saving', () => {
  it('sends only the days that actually changed', () => {
    const pending = new Map<string, PendingDay>([
      [cellKey('line', DATES[1]!), { value: 0 }], // an absence
      [cellKey('line', DATES[2]!), { value: 1 }], // typed, but already 1
    ]);
    expect(buildChanges([row([1, 1, 1, 1, 1, 0.5, 0])], pending, 'site')).toEqual([
      { payLineId: 'line', date: DATES[1], siteId: 'site', value: 0 },
    ]);
  });

  it('sends overtime only when it was entered, so the API keeps what is recorded', () => {
    const pending = new Map<string, PendingDay>([[cellKey('line', DATES[0]!), { value: 1, overtimeCents: 15_000 }]]);
    expect(buildChanges([row([1])], pending, 'site')).toEqual([
      { payLineId: 'line', date: DATES[0], siteId: 'site', value: 1, overtimeCents: 15_000 },
    ]);
  });

  it('counts typed days in the row total before they are saved', () => {
    const pending = new Map<string, PendingDay>([[cellKey('line', DATES[0]!), { value: 0 }]]);
    expect(rowDays(row([1, 1, 1, 1, 1, 0.5, 0]), new Map())).toBe(5.5);
    expect(rowDays(row([1, 1, 1, 1, 1, 0.5, 0]), pending)).toBe(4.5);
  });

  it('points at the cells a BR-03 refusal names', () => {
    const details = [{ payLineId: 'line', date: DATES[1], total: 2, workerName: 'Juan Prueba' }];
    expect(violatingCells(details)).toEqual(new Set([cellKey('line', DATES[1]!)]));
    expect(violatingCells(undefined)).toEqual(new Set());
  });
});
