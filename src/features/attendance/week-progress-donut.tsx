import { useState } from 'react';
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from 'rgf-ds';
import { cn } from '@/lib/cn';
import { STATUS_COLOR, progressLabel, weekState, type WeekState } from './site-progress';
import type { SiteProgress } from './use-attendance';

const RING: Record<WeekState, string> = {
  issues: 'text-destructive',
  pending: 'text-warning',
  done: 'text-success',
};

const STATE_LABEL: Record<WeekState, string> = {
  issues: 'Hay obras por corregir',
  pending: 'Faltan obras por revisar',
  done: 'Todas las obras están revisadas',
};

const SIZE = 20;
const STROKE = 3;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * The week at a glance, in the space of an icon: the ring fills as sites are reviewed, and its
 * colour says what is left — red while a site has something to fix, yellow while some are still
 * to review, green when all are done. The detail opens on click.
 */
export function WeekProgressDonut({
  progress,
  onSelect,
}: {
  progress: readonly SiteProgress[];
  onSelect: (siteId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const count = (status: SiteProgress['status']) =>
    progress.filter((entry) => entry.status === status).length;
  const reviewed = count('reviewed');
  const state = weekState(progress);
  const share = progress.length ? reviewed / progress.length : 0;
  const toFix = progress.filter((entry) => entry.status === 'issues');

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <button
            type="button"
            aria-label={`${STATE_LABEL[state]}: ${reviewed} de ${progress.length} revisadas`}
            title={`${reviewed} de ${progress.length} revisadas`}
            className="inline-flex size-7 shrink-0 items-center justify-center rounded-md outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50"
          />
        }
      >
        <svg
          aria-hidden
          width={SIZE}
          height={SIZE}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className={cn('-rotate-90', RING[state])}
        >
          <circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            fill="none"
            strokeWidth={STROKE}
            className="stroke-current opacity-20"
          />
          <circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            fill="none"
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            // A sliver even at zero, so the colour still reads.
            strokeDashoffset={CIRCUMFERENCE * (1 - Math.max(share, 0.04))}
            className="stroke-current transition-[stroke-dashoffset]"
          />
        </svg>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72">
        <PopoverHeader>
          <PopoverTitle>{STATE_LABEL[state]}</PopoverTitle>
          <PopoverDescription>
            {reviewed} de {progress.length} obras revisadas esta semana.
          </PopoverDescription>
        </PopoverHeader>
        <ul className="flex flex-col gap-1.5 text-sm">
          {(
            [
              ['issues', 'Por corregir'],
              ['unreviewed', 'Sin revisar'],
              ['reviewed', 'Revisadas'],
            ] as const
          ).map(([status, label]) => (
            <li key={status} className="flex items-center gap-2">
              <span aria-hidden className={cn('size-2 rounded-[2px]', STATUS_COLOR[status])} />
              <span className="flex-1">{label}</span>
              <span className="tabular-nums text-muted-foreground">{count(status)}</span>
            </li>
          ))}
        </ul>
        {toFix.length > 0 ? (
          <div className="flex flex-col gap-1 border-t border-border pt-3">
            <p className="text-xs font-medium text-muted-foreground">Qué falta corregir</p>
            <ul className="-mx-2 flex max-h-56 flex-col overflow-y-auto">
              {toFix.map((entry) => (
                <li key={entry.site.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      onSelect(entry.site.id);
                    }}
                    className="flex w-full flex-col rounded-md px-2 py-1.5 text-left outline-none hover:bg-muted focus-visible:bg-muted"
                  >
                    <span className="truncate text-sm">{entry.site.name}</span>
                    <span className="truncate text-xs text-destructive">
                      {progressLabel(entry)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
