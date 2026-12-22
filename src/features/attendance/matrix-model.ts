import type { AttendanceChange, MatrixCell, MatrixRow } from './use-attendance';

/**
 * The grid's rules, kept out of the components so they can be tested on their own: what a key
 * does to a day, which days count as exceptions, which ones can be edited here, and what a save
 * sends.
 */

export type DayValue = 1 | 0.5 | 0;

/// BR-01: Monday to Friday 1, Saturday 0.5, Sunday 0. Index 0 is Monday.
export function defaultDayValue(dayIndex: number): DayValue {
  if (dayIndex === 5) return 0.5;
  if (dayIndex === 6) return 0;
  return 1;
}

/// A click walks a day round 1 → ½ → 0 → 1. An empty day starts at its default.
export function nextDayValue(current: number | null, dayIndex: number): DayValue {
  if (current === null) return defaultDayValue(dayIndex);
  if (current === 1) return 0.5;
  if (current === 0.5) return 0;
  return 1;
}

/// The keys the spec names: 1, 5 (for ½) and 0.
export function dayValueForKey(key: string): DayValue | null {
  if (key === '1') return 1;
  if (key === '5') return 0.5;
  if (key === '0') return 0;
  return null;
}

/// Only the exceptions stand out: a day that differs from what the week assumes by default.
export function isException(value: number | null, dayIndex: number): boolean {
  return value !== null && value !== defaultDayValue(dayIndex);
}

/**
 * A day is edited at the site the person stood at that day (BR-05). Days spent elsewhere are shown
 * greyed and edited from that site's grid. A day already recorded here stays editable wherever
 * the history places the person, so a wrong day can always be corrected where it was entered; and
 * someone added to this grid by hand can be marked on any day.
 */
export function isEditable(
  cell: MatrixCell,
  options: { weekClosed: boolean; addedByHand: boolean },
): boolean {
  if (options.weekClosed) return false;
  return cell.assignedHere || cell.value !== null || options.addedByHand;
}

// ------------------------------------------------------------------ pending edits

export interface PendingDay {
  value: DayValue;
  overtimeCents?: number;
}

export const cellKey = (payLineId: string, date: string) => `${payLineId}|${date}`;

/// The value a cell shows: what is being typed, or what is recorded.
export function shownValue(cell: MatrixCell, pending: PendingDay | undefined): number | null {
  return pending ? pending.value : cell.value;
}

export function shownOvertime(cell: MatrixCell, pending: PendingDay | undefined): number {
  return pending?.overtimeCents ?? cell.overtimeCents;
}

/// Days at this site, counting what has been typed and not saved. Days, not money: pay is worked
/// out by the API (BR-02) and comes back with the save.
export function rowDays(row: MatrixRow, pending: ReadonlyMap<string, PendingDay>): number {
  return row.cells.reduce(
    (sum, cell) => sum + (shownValue(cell, pending.get(cellKey(row.payLineId, cell.date))) ?? 0),
    0,
  );
}

/**
 * The batch a save sends. A pending day equal to what is recorded is left out: there is nothing
 * to change, and sending it would only add noise to the history.
 */
export function buildChanges(
  rows: readonly MatrixRow[],
  pending: ReadonlyMap<string, PendingDay>,
  siteId: string,
): AttendanceChange[] {
  const changes: AttendanceChange[] = [];
  for (const row of rows) {
    for (const cell of row.cells) {
      const edit = pending.get(cellKey(row.payLineId, cell.date));
      if (!edit) continue;
      const overtimeCents = edit.overtimeCents ?? cell.overtimeCents;
      if (edit.value === cell.value && overtimeCents === cell.overtimeCents) continue;
      changes.push({
        payLineId: row.payLineId,
        date: cell.date,
        siteId,
        value: edit.value,
        ...(edit.overtimeCents === undefined ? {} : { overtimeCents: edit.overtimeCents }),
      });
    }
  }
  return changes;
}

/// The cells a BR-03 refusal names, so they can be pointed at on the grid.
export function violatingCells(details: unknown): Set<string> {
  if (!Array.isArray(details)) return new Set();
  return new Set(
    details
      .filter(
        (item): item is { payLineId: string; date: string } =>
          typeof item === 'object' && item !== null && 'payLineId' in item && 'date' in item,
      )
      .map((item) => cellKey(item.payLineId, item.date)),
  );
}

/// "4½", "½", "5": how the Excel writes a count of days.
export function formatDays(days: number): string {
  const whole = Math.floor(days);
  const half = Math.round((days - whole) * 2) === 1;
  if (!half) return String(whole);
  return whole === 0 ? '½' : `${whole}½`;
}

export interface HandAddedPayLine {
  workerId: string;
  workerName: string;
  alias: string | null;
  active: boolean;
  payLineId: string;
  position: string;
  weeklyWageCents: number | null;
}

/**
 * A row for someone who is not on this site's list, added from the search. Every day starts empty
 * and editable; BR-03 is still checked by the API on save, so a day they already have at another
 * site cannot be doubled here.
 */
export function handAddedRow(line: HandAddedPayLine, dates: readonly string[]): MatrixRow {
  return {
    payLineId: line.payLineId,
    workerId: line.workerId,
    workerName: line.workerName,
    alias: line.alias,
    position: line.position,
    active: line.active,
    weeklyWageCents: line.weeklyWageCents,
    cells: dates.map((date) => ({
      date,
      value: null,
      overtimeCents: 0,
      source: null,
      late: false,
      assignedHere: false,
      elsewhere: [],
      punchIn: null,
      punchOut: null,
      addedOnSite: false,
      conflict: false,
    })),
    days: 0,
    overtimeCents: 0,
    payCents: null,
  };
}

/// "250", "250.5", "$1,250.50" → cents; empty is zero. Null when it is not an amount.
export function parsePesos(text: string): number | null {
  const cleaned = text.replace(/[$,\s]/g, '');
  if (cleaned === '') return 0;
  if (!/^\d+(\.\d{0,2})?$/.test(cleaned)) return null;
  return Math.round(Number(cleaned) * 100);
}
