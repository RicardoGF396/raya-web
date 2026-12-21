import { useRef, useState, type KeyboardEvent } from 'react';
import {
  Badge,
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from 'rgf-ds';
import { cn } from '@/lib/cn';
import { formatCents, formatDayValue } from '@/lib/format';
import { WEEKDAY_LABELS } from '@/lib/week';
import {
  cellKey,
  dayValueForKey,
  defaultDayValue,
  formatDays,
  isEditable,
  isException,
  nextDayValue,
  rowDays,
  shownOvertime,
  shownValue,
  type DayValue,
  type PendingDay,
} from './matrix-model';
import { OvertimePopover } from './overtime-popover';
import type { MatrixCell, MatrixRow } from './use-attendance';

interface AttendanceGridProps {
  dates: readonly string[];
  rows: readonly MatrixRow[];
  /// Pay lines added by hand from the search: every day of theirs is editable.
  handAdded: ReadonlySet<string>;
  pending: ReadonlyMap<string, PendingDay>;
  /// Cells a BR-03 refusal pointed at.
  violations: ReadonlySet<string>;
  readOnly: boolean;
  onSetDay: (row: MatrixRow, cell: MatrixCell, value: DayValue) => void;
  onSetOvertime: (row: MatrixRow, cell: MatrixCell, cents: number) => void;
}

const dayNumber = (date: string) => Number(date.slice(8, 10));

/**
 * The week of one site as a grid, person × day. Only the exceptions stand out; the cursor moves
 * with the arrows, and 1, 5 and 0 mark a day without reaching for the mouse — the spec's bar is a
 * 40-person site with three absences in under a minute.
 */
export function AttendanceGrid({
  dates,
  rows,
  handAdded,
  pending,
  violations,
  readOnly,
  onSetDay,
  onSetOvertime,
}: AttendanceGridProps) {
  // One tab stop for the whole grid; the arrows do the rest (a roving tabindex).
  const [cursor, setCursor] = useState({ row: 0, day: 0 });
  const cells = useRef(new Map<string, HTMLButtonElement>());

  const moveTo = (row: number, day: number) => {
    const next = {
      row: Math.min(Math.max(row, 0), rows.length - 1),
      day: Math.min(Math.max(day, 0), dates.length - 1),
    };
    setCursor(next);
    cells.current.get(`${next.row}:${next.day}`)?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, rowIndex: number, dayIndex: number, editable: boolean) => {
    const moves: Record<string, [number, number]> = {
      ArrowUp: [rowIndex - 1, dayIndex],
      ArrowDown: [rowIndex + 1, dayIndex],
      ArrowLeft: [rowIndex, dayIndex - 1],
      ArrowRight: [rowIndex, dayIndex + 1],
      Home: [rowIndex, 0],
      End: [rowIndex, dates.length - 1],
    };
    const move = moves[event.key];
    if (move) {
      event.preventDefault();
      moveTo(move[0], move[1]);
      return;
    }
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const value = dayValueForKey(event.key);
    if (value === null) return;
    event.preventDefault();
    if (!editable) return;
    const row = rows[rowIndex]!;
    onSetDay(row, row.cells[dayIndex]!, value);
  };

  const dayTotals = dates.map((date) =>
    rows.reduce((sum, row) => {
      const cell = row.cells.find((candidate) => candidate.date === date);
      return sum + (cell ? (shownValue(cell, pending.get(cellKey(row.payLineId, date))) ?? 0) : 0);
    }, 0),
  );
  const totalDays = rows.reduce((sum, row) => sum + rowDays(row, pending), 0);
  const totalOvertime = rows.reduce(
    (sum, row) =>
      sum + row.cells.reduce((inner, cell) => inner + shownOvertime(cell, pending.get(cellKey(row.payLineId, cell.date))), 0),
    0,
  );
  const totalPay = rows.reduce((sum, row) => sum + (row.payCents ?? 0), 0);

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-background">
      <Table aria-label="Asistencia de la semana" className="tabular-nums">
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="sticky left-0 z-10 min-w-56 bg-background">Persona</TableHead>
            {dates.map((date, index) => (
              <TableHead
                key={date}
                className={cn('w-14 text-center', index >= 5 && 'text-muted-foreground')}
              >
                <span className="flex flex-col leading-tight">
                  <span>{WEEKDAY_LABELS[index]}</span>
                  <span className="text-xs font-normal text-muted-foreground">{dayNumber(date)}</span>
                </span>
              </TableHead>
            ))}
            <TableHead className="w-28 text-right">Extras</TableHead>
            <TableHead className="w-16 text-right">Días</TableHead>
            <TableHead className="w-32 text-right">Total</TableHead>
          </TableRow>
        </TableHeader>

        <TableBody>
          {rows.map((row, rowIndex) => {
            const addedByHand = handAdded.has(row.payLineId);
            const dirty = row.cells.some((cell) => pending.has(cellKey(row.payLineId, cell.date)));
            return (
              <TableRow key={row.payLineId} className="hover:bg-transparent">
                <TableCell className="sticky left-0 z-10 bg-background py-1.5">
                  <div className="flex items-center gap-2">
                    <div className="flex min-w-0 flex-col">
                      <span className="truncate font-medium">{row.workerName}</span>
                      <span className="truncate text-xs text-muted-foreground">
                        {row.position}
                        {row.alias ? ` · ${row.alias}` : ''}
                      </span>
                    </div>
                    {!row.active ? <Badge variant="outline">Baja</Badge> : null}
                    {addedByHand ? <Badge variant="secondary">Agregada</Badge> : null}
                  </div>
                </TableCell>

                {row.cells.map((cell, dayIndex) => {
                  const key = cellKey(row.payLineId, cell.date);
                  const edit = pending.get(key);
                  const value = shownValue(cell, edit);
                  const editable = isEditable(cell, { weekClosed: readOnly, addedByHand });
                  const elsewhere = cell.elsewhere.reduce((sum, other) => sum + other.value, 0);
                  const greyed = !editable && value === null;
                  const focused = cursor.row === rowIndex && cursor.day === dayIndex;
                  const label =
                    `${row.workerName}, ${WEEKDAY_LABELS[dayIndex]} ${dayNumber(cell.date)}: ` +
                    (value !== null
                      ? `${formatDayValue(value)} día`
                      : greyed && elsewhere > 0
                        ? `en ${cell.elsewhere.map((other) => other.siteName).join(' y ')}`
                        : 'sin registro') +
                    (edit ? ', sin guardar' : '');

                  const button = (
                    <button
                      type="button"
                      ref={(node) => {
                        if (node) cells.current.set(`${rowIndex}:${dayIndex}`, node);
                        else cells.current.delete(`${rowIndex}:${dayIndex}`);
                      }}
                      tabIndex={focused ? 0 : -1}
                      aria-label={label}
                      aria-disabled={!editable || undefined}
                      onFocus={() => setCursor({ row: rowIndex, day: dayIndex })}
                      onClick={() => editable && onSetDay(row, cell, nextDayValue(value, dayIndex))}
                      onKeyDown={(event) => onKeyDown(event, rowIndex, dayIndex, editable)}
                      className={cn(
                        'relative flex h-10 w-full items-center justify-center text-sm outline-none transition-colors',
                        'focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary',
                        editable ? 'cursor-pointer hover:bg-accent/60' : 'cursor-default',
                        greyed && 'bg-muted/50 text-muted-foreground',
                        editable && value === 0 && defaultDayValue(dayIndex) > 0 && 'bg-destructive/10 font-medium text-destructive',
                        editable &&
                          isException(value, dayIndex) &&
                          !(value === 0 && defaultDayValue(dayIndex) > 0) &&
                          'bg-warning/15 font-medium',
                        violations.has(key) && 'ring-2 ring-inset ring-destructive',
                      )}
                    >
                      {value !== null ? formatDayValue(value) : greyed && elsewhere > 0 ? formatDayValue(elsewhere) : '—'}
                      {edit ? (
                        <span aria-hidden className="absolute top-1 right-1 size-1.5 rounded-full bg-primary" />
                      ) : null}
                      {cell.late ? (
                        <span aria-hidden className="absolute bottom-1 left-1 size-1.5 rounded-full bg-warning" />
                      ) : null}
                    </button>
                  );

                  const hint = greyed && elsewhere > 0
                    ? cell.elsewhere.map((other) => `En ${other.siteName}: ${formatDayValue(other.value)}`).join(' · ')
                    : cell.late
                      ? 'Se capturó después del corte'
                      : null;

                  return (
                    <TableCell key={cell.date} className="p-0">
                      {hint ? (
                        <Tooltip>
                          <TooltipTrigger render={button} />
                          <TooltipContent>{hint}</TooltipContent>
                        </Tooltip>
                      ) : (
                        button
                      )}
                    </TableCell>
                  );
                })}

                <TableCell className="p-0 text-right">
                  <OvertimePopover
                    row={row}
                    pending={pending}
                    readOnly={readOnly}
                    addedByHand={addedByHand}
                    onSetOvertime={onSetOvertime}
                  />
                </TableCell>
                <TableCell className="text-right">{formatDays(rowDays(row, pending))}</TableCell>
                <TableCell className="text-right">
                  {row.payCents === null ? (
                    <span className="text-xs text-muted-foreground">Sin sueldo</span>
                  ) : (
                    <span
                      className={cn(dirty && 'text-muted-foreground')}
                      title={dirty ? 'Se recalcula al guardar' : undefined}
                    >
                      {formatCents(row.payCents)}
                    </span>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>

        <TableFooter>
          <TableRow className="hover:bg-transparent">
            <TableCell className="sticky left-0 z-10 bg-muted font-medium">
              {rows.length === 1 ? '1 persona' : `${rows.length} personas`}
            </TableCell>
            {dayTotals.map((total, index) => (
              <TableCell key={dates[index]} className="text-center text-muted-foreground">
                {formatDays(total)}
              </TableCell>
            ))}
            <TableCell className="text-right">{totalOvertime > 0 ? formatCents(totalOvertime) : '—'}</TableCell>
            <TableCell className="text-right font-medium">{formatDays(totalDays)}</TableCell>
            <TableCell className="text-right font-medium">{formatCents(totalPay)}</TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    </div>
  );
}
