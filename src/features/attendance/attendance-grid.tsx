import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Briefcase, Clock, CurrencyDollar, Hash, Signature, SignIn } from '@phosphor-icons/react';
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
  Skeleton,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from 'rgf-ds';
import { EntityAvatar } from '@/components/entity-avatar';
import { StatusPill } from '@/components/status-pill';
import { cn } from '@/lib/cn';
import { formatCents, formatDayValue } from '@/lib/format';
import { todayInMexico, WEEKDAY_LABELS } from '@/lib/week';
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
import { PunchDetails } from './punch-details';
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
  /// The grid has scrolled sideways: the pinned column casts its shadow.
  scrolled?: boolean;
  onSetDay: (row: MatrixRow, cell: MatrixCell, value: DayValue) => void;
  onSetOvertime: (row: MatrixRow, cell: MatrixCell, cents: number) => void;
}

const dayNumber = (date: string) => Number(date.slice(8, 10));

// A spreadsheet's grid: every cell carries its right and bottom rule. `border-separate` on the
// table, because sticky cells lose their borders under `border-collapse`.
const GRID = 'border-r border-b border-border last:border-r-0';
const HEAD = cn(
  GRID,
  'sticky top-0 z-10 h-10 bg-card px-3 text-[0.8rem] font-medium text-foreground',
);
// Body cells: the faint grey of the record tables, which sets what can be changed apart from the
// white header and footer. Solid, so the pinned cell hides what scrolls under it.
const BODY = 'bg-[color-mix(in_oklab,var(--muted)_45%,var(--card))]';
const ROW_HOVER = 'group-hover:bg-[color-mix(in_oklab,var(--muted)_90%,var(--card))]';
// The person column stays put while the week scrolls sideways.
const PINNED = 'sticky left-0 z-20';
// The loading bars: the same faint tint the record tables' skeletons use.
const BAR = 'bg-foreground/8';
// Only once the grid has scrolled sideways: the pinned column floats over the rest.
const PINNED_SHADOW =
  'shadow-[6px_0_8px_-6px_color-mix(in_oklab,var(--foreground)_25%,transparent)]';

function HeadLabel({ icon, children }: { icon?: ReactNode; children: ReactNode }) {
  return (
    <span className="flex items-center gap-1.5">
      {icon ? <span className="text-muted-foreground [&>svg]:size-3.5">{icon}</span> : null}
      {children}
    </span>
  );
}

/**
 * The week of one site as a grid, person × day, drawn like the record tables elsewhere in the app:
 * full width, ruled like a spreadsheet, one line per person. Only the exceptions stand out; the
 * cursor moves with the arrows, and 1, 5 and 0 mark a day without reaching for the mouse — the
 * spec's bar is a 40-person site with three absences in under a minute.
 */
export function AttendanceGrid({
  dates,
  rows,
  handAdded,
  pending,
  violations,
  readOnly,
  scrolled = false,
  onSetDay,
  onSetOvertime,
}: AttendanceGridProps) {
  const pinned = (extra: string) => cn(PINNED, scrolled && PINNED_SHADOW, extra);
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

  const onKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    rowIndex: number,
    dayIndex: number,
    editable: boolean,
  ) => {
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
      sum +
      row.cells.reduce(
        (inner, cell) =>
          inner + shownOvertime(cell, pending.get(cellKey(row.payLineId, cell.date))),
        0,
      ),
    0,
  );
  const totalPay = rows.reduce((sum, row) => sum + (row.payCents ?? 0), 0);

  return (
    <Table
      aria-label="Asistencia de la semana"
      className="w-full min-w-max border-separate border-spacing-0 text-sm tabular-nums"
    >
      <GridHeader dates={dates} personClass={pinned('z-30 w-72 min-w-72')} />

      <TableBody>
        {rows.map((row, rowIndex) => {
          const addedByHand = handAdded.has(row.payLineId);
          const dirty = row.cells.some((cell) => pending.has(cellKey(row.payLineId, cell.date)));
          return (
            <TableRow key={row.payLineId} className="group border-0 hover:bg-transparent">
              <TableCell className={cn(GRID, 'bg-card', ROW_HOVER, pinned('h-9 py-0 font-medium'))}>
                <div className="flex items-center gap-2">
                  <EntityAvatar seed={row.workerId} kind="person" size="sm" className="shrink-0" />
                  <span className="truncate">{row.workerName}</span>
                  {row.alias ? (
                    <span className="truncate font-normal text-muted-foreground">{row.alias}</span>
                  ) : null}
                  {!row.active ? <StatusPill tone="neutral">Baja</StatusPill> : null}
                  {addedByHand ? <StatusPill tone="info">Agregada</StatusPill> : null}
                </div>
              </TableCell>
              <TableCell className={cn(GRID, BODY, ROW_HOVER, 'h-9 py-0')}>
                <span className="truncate">{row.position}</span>
              </TableCell>

              {row.cells.map((cell, dayIndex) => {
                const key = cellKey(row.payLineId, cell.date);
                const edit = pending.get(key);
                const value = shownValue(cell, edit);
                const editable = isEditable(cell, { weekClosed: readOnly, addedByHand });
                const elsewhere = cell.elsewhere.reduce((sum, other) => sum + other.value, 0);
                const greyed = !editable && value === null;
                const focused = cursor.row === rowIndex && cursor.day === dayIndex;
                const absence = editable && value === 0 && defaultDayValue(dayIndex) > 0;
                const signed = cell.punchIn !== null || cell.punchOut !== null;
                const label =
                  `${row.workerName}, ${WEEKDAY_LABELS[dayIndex]} ${dayNumber(cell.date)}: ` +
                  (value !== null
                    ? `${formatDayValue(value)} día`
                    : greyed && elsewhere > 0
                      ? `en ${cell.elsewhere.map((other) => other.siteName).join(' y ')}`
                      : 'sin registro') +
                  (edit ? ', sin guardar' : '') +
                  (signed ? (cell.punchOut ? ', con firmas' : ', entrada sin salida') : '') +
                  (cell.conflict ? ', en conflicto con otra obra' : '');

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
                      'relative flex h-9 w-full items-center justify-center outline-none',
                      // The selected cell gets the blue outline a spreadsheet gives it.
                      'focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary',
                      editable ? 'cursor-pointer hover:bg-accent' : 'cursor-default',
                      greyed && 'bg-muted/60 text-muted-foreground',
                      absence && 'bg-destructive/10 font-medium text-destructive',
                      editable &&
                        !absence &&
                        isException(value, dayIndex) &&
                        'bg-warning/15 font-medium',
                      violations.has(key) && 'ring-2 ring-inset ring-destructive',
                      // Sprint 3B: signed in and out, but the day did not fit (BR-03). Normis decides.
                      cell.conflict && !violations.has(key) && 'ring-2 ring-inset ring-warning',
                    )}
                  >
                    {value !== null
                      ? formatDayValue(value)
                      : greyed && elsewhere > 0
                        ? formatDayValue(elsewhere)
                        : ''}
                    {edit ? (
                      <span
                        aria-hidden
                        className="absolute top-1 right-1 size-1.5 rounded-full bg-primary"
                      />
                    ) : null}
                    {cell.late ? (
                      <span
                        aria-hidden
                        className="absolute bottom-1 left-1 size-1.5 rounded-full bg-warning"
                      />
                    ) : null}
                    {signed ? (
                      // In and out: signed. Only in: still pending its exit (BR-18).
                      cell.punchOut ? (
                        <Signature
                          aria-hidden
                          className="absolute right-0.5 bottom-0.5 size-3 text-muted-foreground"
                        />
                      ) : (
                        <SignIn
                          aria-hidden
                          weight="bold"
                          className="absolute right-0.5 bottom-0.5 size-3 text-warning"
                        />
                      )
                    ) : null}
                    {cell.addedOnSite ? (
                      <span
                        aria-hidden
                        className="absolute top-1 left-1 size-1.5 rounded-full bg-primary/60"
                      />
                    ) : null}
                  </button>
                );

                const hint: ReactNode = signed ? (
                  <PunchDetails cell={cell} />
                ) : greyed && elsewhere > 0 ? (
                  cell.elsewhere
                    .map((other) => `En ${other.siteName}: ${formatDayValue(other.value)}`)
                    .join(' · ')
                ) : cell.late ? (
                  'Se capturó después del corte'
                ) : null;

                return (
                  <TableCell key={cell.date} className={cn(GRID, BODY, ROW_HOVER, 'p-0')}>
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

              <TableCell className={cn(GRID, BODY, ROW_HOVER, 'p-0')}>
                <OvertimePopover
                  row={row}
                  pending={pending}
                  readOnly={readOnly}
                  addedByHand={addedByHand}
                  onSetOvertime={onSetOvertime}
                />
              </TableCell>
              <TableCell className={cn(GRID, BODY, ROW_HOVER, 'h-9 py-0 text-right')}>
                {formatDays(rowDays(row, pending))}
              </TableCell>
              <TableCell className={cn(GRID, BODY, ROW_HOVER, 'h-9 py-0 text-right')}>
                {row.payCents === null ? (
                  <span className="text-muted-foreground">Sin sueldo</span>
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

      <TableFooter className="border-0 bg-card font-normal">
        <TableRow className="border-0 hover:bg-transparent">
          <TableCell className={cn(GRID, 'bg-card', pinned('h-10 py-0 text-right'))}>
            <span className="font-medium">{rows.length}</span>{' '}
            <span className="text-muted-foreground">
              {rows.length === 1 ? 'persona' : 'personas'}
            </span>
          </TableCell>
          <TableCell className={cn(GRID, 'h-10 py-0')} />
          {dayTotals.map((total, index) => (
            <TableCell
              key={dates[index]}
              className={cn(GRID, 'h-10 py-0 text-center text-muted-foreground')}
            >
              {formatDays(total)}
            </TableCell>
          ))}
          <TableCell className={cn(GRID, 'h-10 py-0 text-right text-muted-foreground')}>
            {totalOvertime > 0 ? formatCents(totalOvertime) : ''}
          </TableCell>
          <TableCell className={cn(GRID, 'h-10 py-0 text-right font-medium')}>
            {formatDays(totalDays)}
          </TableCell>
          <TableCell className={cn(GRID, 'h-10 py-0 text-right font-medium')}>
            {formatCents(totalPay)}
          </TableCell>
        </TableRow>
      </TableFooter>
    </Table>
  );
}

/// The grid's header row. The loading grid draws the same one: the week's days are known before
/// the people are, so only the rows below wait.
function GridHeader({ dates, personClass }: { dates: readonly string[]; personClass: string }) {
  const today = todayInMexico();
  return (
    <TableHeader className="[&_tr]:border-0">
      <TableRow className="border-0 hover:bg-transparent">
        <TableHead className={cn(HEAD, personClass)}>Persona</TableHead>
        <TableHead className={cn(HEAD, 'min-w-40')}>
          <HeadLabel icon={<Briefcase aria-hidden />}>Puesto</HeadLabel>
        </TableHead>
        {dates.map((date, index) => (
          <TableHead key={date} className={cn(HEAD, 'w-16 min-w-16 px-0 text-center')}>
            <span className={cn(index >= 5 && 'text-muted-foreground')}>
              {WEEKDAY_LABELS[index]}
            </span>{' '}
            {date === today ? (
              // TODO(rgf-ds): DS-23, rgf-ds has no --destructive-foreground token for text on red.
              <span
                aria-current="date"
                title="Hoy"
                className="inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-destructive px-1 font-medium text-white"
              >
                {dayNumber(date)}
              </span>
            ) : (
              <span className="font-normal text-muted-foreground">{dayNumber(date)}</span>
            )}
          </TableHead>
        ))}
        <TableHead className={cn(HEAD, 'w-32 min-w-32')}>
          <HeadLabel icon={<Clock aria-hidden />}>Extras</HeadLabel>
        </TableHead>
        <TableHead className={cn(HEAD, 'w-24 min-w-24')}>
          <HeadLabel icon={<Hash aria-hidden />}>Días</HeadLabel>
        </TableHead>
        <TableHead className={cn(HEAD, 'w-36 min-w-36')}>
          <HeadLabel icon={<CurrencyDollar aria-hidden />}>Total</HeadLabel>
        </TableHead>
      </TableRow>
    </TableHeader>
  );
}

const SKELETON_ROWS = 8;
const SKELETON_NAME_WIDTHS = ['w-36', 'w-28', 'w-40', 'w-32', 'w-24', 'w-36', 'w-28', 'w-32'];
const SKELETON_POSITION_WIDTHS = ['w-16', 'w-12', 'w-20', 'w-14'];

/**
 * The grid while its people load, cell for cell the same as the loaded one: the real header, rows
 * of the same height with the avatar and the day columns where they will be, and the totals row.
 */
export function AttendanceGridSkeleton({ dates }: { dates: readonly string[] }) {
  const pinnedCell = cn(PINNED, 'h-9 py-0');
  return (
    <Table
      aria-hidden
      className="w-full min-w-max border-separate border-spacing-0 text-sm tabular-nums"
    >
      <GridHeader dates={dates} personClass={cn(PINNED, 'z-30 w-72 min-w-72')} />
      <TableBody>
        {Array.from({ length: SKELETON_ROWS }, (_, row) => (
          <TableRow key={row} className="border-0 hover:bg-transparent">
            <TableCell className={cn(GRID, 'bg-card', pinnedCell)}>
              <div className="flex items-center gap-2">
                <Skeleton className={cn(BAR, 'size-6 shrink-0 rounded-full')} />
                <Skeleton
                  className={cn(
                    BAR,
                    'h-3',
                    SKELETON_NAME_WIDTHS[row % SKELETON_NAME_WIDTHS.length],
                  )}
                />
              </div>
            </TableCell>
            <TableCell className={cn(GRID, BODY, 'h-9 py-0')}>
              <Skeleton
                className={cn(
                  BAR,
                  'h-3',
                  SKELETON_POSITION_WIDTHS[row % SKELETON_POSITION_WIDTHS.length],
                )}
              />
            </TableCell>
            {dates.map((date) => (
              <TableCell key={date} className={cn(GRID, BODY, 'h-9 p-0')}>
                <Skeleton className={cn(BAR, 'mx-auto h-3 w-3')} />
              </TableCell>
            ))}
            <TableCell className={cn(GRID, BODY, 'h-9 py-0')} />
            <TableCell className={cn(GRID, BODY, 'h-9 py-0')}>
              <Skeleton className={cn(BAR, 'ml-auto h-3 w-6')} />
            </TableCell>
            <TableCell className={cn(GRID, BODY, 'h-9 py-0')}>
              <Skeleton className={cn(BAR, 'ml-auto h-3 w-20')} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
      <TableFooter className="border-0 bg-card font-normal">
        <TableRow className="border-0 hover:bg-transparent">
          <TableCell className={cn(GRID, 'bg-card', PINNED, 'h-10 py-0')}>
            <Skeleton className={cn(BAR, 'ml-auto h-3 w-20')} />
          </TableCell>
          <TableCell className={cn(GRID, 'h-10 py-0')} />
          {dates.map((date) => (
            <TableCell key={date} className={cn(GRID, 'h-10 p-0')}>
              <Skeleton className={cn(BAR, 'mx-auto h-3 w-4')} />
            </TableCell>
          ))}
          <TableCell className={cn(GRID, 'h-10 py-0')} />
          <TableCell className={cn(GRID, 'h-10 py-0')}>
            <Skeleton className={cn(BAR, 'ml-auto h-3 w-8')} />
          </TableCell>
          <TableCell className={cn(GRID, 'h-10 py-0')}>
            <Skeleton className={cn(BAR, 'ml-auto h-3 w-24')} />
          </TableCell>
        </TableRow>
      </TableFooter>
    </Table>
  );
}
