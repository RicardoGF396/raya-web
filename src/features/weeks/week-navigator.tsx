import { useMemo, useState } from 'react';
import { CalendarDots, CaretDown, CaretLeft, CaretRight, Check } from '@phosphor-icons/react';
import { Button, ButtonGroup, Popover, PopoverContent, PopoverTrigger } from 'rgf-ds';
import { StatusPill } from '@/components/status-pill';
import { cn } from '@/lib/cn';
import { formatWeekRange, formatWeekSpan } from '@/lib/format';
import { addDays, mondayOf, shiftWeek, weeksOfMonth } from '@/lib/week';
import type { WeekSummary } from './use-weeks';

interface WeekNavigatorProps {
  /// The Monday of the week shown.
  monday: string;
  onChange: (monday: string) => void;
  /// Weeks the system already has, for their status. With `existingOnly`, the only ones to pick.
  weeks?: readonly WeekSummary[];
  /// Lists that only make sense for a week that exists (expenses, agreements, reports).
  existingOnly?: boolean;
  disabled?: boolean;
}

const MONTHS = Array.from({ length: 12 }, (_, month) =>
  new Intl.DateTimeFormat('es-MX', { month: 'short' })
    .format(new Date(2026, month, 1))
    .replace('.', ''),
);
const MONTH_NAMES = Array.from({ length: 12 }, (_, month) =>
  new Intl.DateTimeFormat('es-MX', { month: 'long' }).format(new Date(2026, month, 1)),
);
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const pad = (value: number) => String(value).padStart(2, '0');

const yearMonthOf = (monday: string) => ({
  year: Number(monday.slice(0, 4)),
  month: Number(monday.slice(5, 7)) - 1,
});

/**
 * The week to work on: arrows to step one week at a time, and the range itself opens a picker
 * that goes year, then month, then the weeks of that month.
 */
export function WeekNavigator({
  monday,
  onChange,
  weeks = [],
  existingOnly = false,
  disabled = false,
}: WeekNavigatorProps) {
  const thisMonday = mondayOf();
  const byMonday = useMemo(
    () => new Map(weeks.map((summary) => [summary.week.startsOn, summary])),
    [weeks],
  );
  const known = useMemo(() => [...byMonday.keys()].sort(), [byMonday]);
  const selectable = (candidate: string) => !existingOnly || byMonday.has(candidate);

  // Stepping: one week either way, or, on a list of existing weeks, the nearest one that exists.
  const step = (direction: 1 | -1): string | undefined => {
    if (!existingOnly) return shiftWeek(monday, direction);
    return direction === 1
      ? known.find((candidate) => candidate > monday)
      : [...known].reverse().find((candidate) => candidate < monday);
  };
  const previous = step(-1);
  const next = step(1);

  const [open, setOpen] = useState(false);
  const [view, setView] = useState<'months' | 'weeks'>('weeks');
  const [shown, setShown] = useState(() => yearMonthOf(monday));

  const openPicker = (next: boolean) => {
    if (next) {
      // Opens on the month of the week shown, already listing its weeks.
      setShown(yearMonthOf(monday));
      setView('weeks');
    }
    setOpen(next);
  };
  const choose = (candidate: string) => {
    setOpen(false);
    if (candidate !== monday) onChange(candidate);
  };

  const monthsWithWeeks = useMemo(() => {
    const months = new Set<string>();
    // A week counts for the month of its Monday and of its Sunday.
    for (const candidate of known) {
      months.add(candidate.slice(0, 7));
      months.add(addDays(candidate, 6).slice(0, 7));
    }
    return months;
  }, [known]);
  const today = yearMonthOf(thisMonday);
  const selectedMonth = yearMonthOf(monday);

  return (
    <div className="flex items-center gap-2">
      <ButtonGroup>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label="Semana anterior"
          title="Semana anterior"
          disabled={disabled || !previous}
          onClick={() => previous && onChange(previous)}
        >
          <CaretLeft aria-hidden />
        </Button>
        <Popover open={open} onOpenChange={openPicker}>
          <PopoverTrigger
            render={
              <Button
                variant="outline"
                size="sm"
                disabled={disabled}
                aria-label={`Elegir la semana. ${formatWeekRange(monday)}`}
                className="min-w-60 justify-between gap-2 font-normal"
              />
            }
          >
            <span className="flex items-center gap-2">
              <CalendarDots aria-hidden className="text-muted-foreground" />
              {formatWeekRange(monday)}
            </span>
            <CaretDown aria-hidden className="text-muted-foreground" />
          </PopoverTrigger>
          <PopoverContent align="start" className="w-88 p-0">
            {view === 'months' ? (
              <div className="flex flex-col">
                <PickerHeader
                  title={String(shown.year)}
                  previousLabel="Año anterior"
                  nextLabel="Año siguiente"
                  onPrevious={() => setShown((current) => ({ ...current, year: current.year - 1 }))}
                  onNext={() => setShown((current) => ({ ...current, year: current.year + 1 }))}
                />
                <div
                  role="grid"
                  aria-label={`Meses de ${shown.year}`}
                  className="grid grid-cols-3 gap-1 p-2"
                >
                  {MONTHS.map((label, month) => {
                    const key = `${shown.year}-${pad(month + 1)}`;
                    const isSelected =
                      selectedMonth.year === shown.year && selectedMonth.month === month;
                    const isToday = today.year === shown.year && today.month === month;
                    const usable = !existingOnly || monthsWithWeeks.has(key);
                    return (
                      <Button
                        key={key}
                        variant={isSelected ? 'default' : 'ghost'}
                        size="sm"
                        disabled={!usable}
                        aria-label={`${capitalize(MONTH_NAMES[month] ?? label)} de ${shown.year}`}
                        aria-current={isToday ? 'date' : undefined}
                        className={cn(
                          'relative h-10 capitalize',
                          isToday && !isSelected && 'font-semibold text-primary',
                        )}
                        onClick={() => {
                          setShown({ year: shown.year, month });
                          setView('weeks');
                        }}
                      >
                        {label}
                        {monthsWithWeeks.has(key) && !isSelected ? (
                          <span
                            aria-hidden
                            className="absolute bottom-1.5 left-1/2 size-1 -translate-x-1/2 rounded-full bg-muted-foreground/50"
                          />
                        ) : null}
                      </Button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="flex flex-col">
                <PickerHeader
                  title={`${capitalize(MONTH_NAMES[shown.month] ?? '')} ${shown.year}`}
                  titleLabel="Elegir otro mes o año"
                  onTitle={() => setView('months')}
                  previousLabel="Mes anterior"
                  nextLabel="Mes siguiente"
                  onPrevious={() =>
                    setShown((current) =>
                      current.month === 0
                        ? { year: current.year - 1, month: 11 }
                        : { ...current, month: current.month - 1 },
                    )
                  }
                  onNext={() =>
                    setShown((current) =>
                      current.month === 11
                        ? { year: current.year + 1, month: 0 }
                        : { ...current, month: current.month + 1 },
                    )
                  }
                />
                <ul
                  aria-label={`Semanas de ${MONTH_NAMES[shown.month]} de ${shown.year}`}
                  className="flex flex-col p-1"
                >
                  {weeksOfMonth(shown.year, shown.month).map((candidate) => {
                    const summary = byMonday.get(candidate);
                    const isSelected = candidate === monday;
                    const usable = selectable(candidate);
                    return (
                      <li key={candidate}>
                        <button
                          type="button"
                          disabled={!usable}
                          aria-current={isSelected ? 'true' : undefined}
                          aria-label={formatWeekRange(candidate)}
                          onClick={() => choose(candidate)}
                          className={cn(
                            'flex h-10 w-full items-center gap-2 rounded-md px-2.5 text-left text-sm outline-none',
                            'hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50',
                            'disabled:pointer-events-none disabled:opacity-50',
                            isSelected && 'bg-muted font-medium',
                          )}
                        >
                          <span className="flex size-4 shrink-0 items-center justify-center">
                            {isSelected ? <Check aria-hidden className="size-4" /> : null}
                          </span>
                          <span className="flex-1 whitespace-nowrap tabular-nums">
                            {formatWeekSpan(candidate)}
                          </span>
                          {candidate === thisMonday ? (
                            <span className="text-xs whitespace-nowrap text-primary">
                              Esta semana
                            </span>
                          ) : null}
                          {summary ? (
                            summary.week.status === 'closed' ? (
                              <StatusPill tone="neutral">Cerrada</StatusPill>
                            ) : (
                              <StatusPill tone="warning">Abierta</StatusPill>
                            )
                          ) : (
                            <span className="text-xs text-muted-foreground">Sin abrir</span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
            {monday !== thisMonday && selectable(thisMonday) ? (
              <div className="border-t border-border p-1">
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full justify-center"
                  onClick={() => choose(thisMonday)}
                >
                  Ir a esta semana
                </Button>
              </div>
            ) : null}
          </PopoverContent>
        </Popover>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label="Semana siguiente"
          title="Semana siguiente"
          disabled={disabled || !next}
          onClick={() => next && onChange(next)}
        >
          <CaretRight aria-hidden />
        </Button>
      </ButtonGroup>
    </div>
  );
}

function PickerHeader({
  title,
  titleLabel,
  onTitle,
  previousLabel,
  nextLabel,
  onPrevious,
  onNext,
}: {
  title: string;
  titleLabel?: string;
  onTitle?: () => void;
  previousLabel: string;
  nextLabel: string;
  onPrevious: () => void;
  onNext: () => void;
}) {
  return (
    <div className="flex items-center gap-1 border-b border-border p-1">
      <Button variant="ghost" size="icon-sm" aria-label={previousLabel} onClick={onPrevious}>
        <CaretLeft aria-hidden />
      </Button>
      {onTitle ? (
        <Button
          variant="ghost"
          size="sm"
          className="flex-1 justify-center gap-1 font-medium"
          aria-label={`${titleLabel}. ${title}`}
          onClick={onTitle}
        >
          {title}
          <CaretDown aria-hidden className="text-muted-foreground" />
        </Button>
      ) : (
        <span className="flex-1 text-center text-sm font-medium">{title}</span>
      )}
      <Button variant="ghost" size="icon-sm" aria-label={nextLabel} onClick={onNext}>
        <CaretRight aria-hidden />
      </Button>
    </div>
  );
}
