import { useMemo, useState } from 'react';
import { CheckCircle, FunnelSimple, MagnifyingGlass, SidebarSimple } from '@phosphor-icons/react';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  Skeleton,
} from 'rgf-ds';
import { cn } from '@/lib/cn';
import { STATUS_COLOR, pendingFirst, progressLabel } from './site-progress';
import type { SiteProgress } from './use-attendance';
import { WeekProgressDonut } from './week-progress-donut';

/// Name widths for the loading list, varied so it reads as names rather than stripes.
const SKELETON_NAME_WIDTHS = ['w-32', 'w-24', 'w-40', 'w-28', 'w-36', 'w-20', 'w-32', 'w-24'];

export type SiteFilter = 'pendientes' | 'todas';

const FILTER_LABEL: Record<SiteFilter, string> = {
  pendientes: 'Pendientes',
  todas: 'Todas',
};

/**
 * The week's sites, each with where it stands: the list Normis works down, one site at a time.
 * Reviewed sites drop off the default filter, so the list empties as the week gets done.
 */
export function SitePanel({
  progress,
  loading,
  selectedId,
  filter,
  onFilterChange,
  onSelect,
  onCollapse,
}: {
  progress: readonly SiteProgress[];
  loading: boolean;
  selectedId: string | undefined;
  filter: SiteFilter;
  onFilterChange: (filter: SiteFilter) => void;
  onSelect: (siteId: string) => void;
  onCollapse: () => void;
}) {
  const [query, setQuery] = useState('');
  const shown = useMemo(() => {
    const term = query.trim().toLowerCase();
    return (filter === 'pendientes' ? pendingFirst(progress) : progress).filter(
      (entry) =>
        // The site being worked on stays in view even once it is reviewed.
        term === '' || entry.site.name.toLowerCase().includes(term) || entry.site.id === selectedId,
    );
  }, [progress, filter, query, selectedId]);
  const listed =
    filter === 'pendientes' && selectedId && !shown.some((entry) => entry.site.id === selectedId)
      ? [...shown, ...progress.filter((entry) => entry.site.id === selectedId)]
      : shown;

  return (
    <aside
      aria-label="Obras de la semana"
      className="flex w-72 shrink-0 flex-col border-r border-border bg-card"
    >
      {/* One row: search, then the filter, the week's progress and hiding the panel. */}
      <div className="flex items-center gap-1 border-b border-border p-2">
        <InputGroup className="h-8 min-w-0 flex-1">
          <InputGroupAddon>
            <MagnifyingGlass aria-hidden />
          </InputGroupAddon>
          <InputGroupInput
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar una obra…"
            aria-label="Buscar una obra"
          />
        </InputGroup>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Filtrar las obras: ${FILTER_LABEL[filter]}`}
                title={`Mostrando: ${FILTER_LABEL[filter]}`}
              />
            }
          >
            <FunnelSimple aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Mostrar</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={filter}
                onValueChange={(value) => onFilterChange(value as SiteFilter)}
              >
                <DropdownMenuRadioItem value="pendientes">Pendientes</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="todas">Todas</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
        {loading ? (
          <Skeleton className="size-7 shrink-0 rounded-full" />
        ) : (
          <WeekProgressDonut progress={progress} onSelect={onSelect} />
        )}
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Ocultar las obras"
          title="Ocultar las obras"
          onClick={onCollapse}
        >
          <SidebarSimple aria-hidden />
        </Button>
      </div>

      <nav className="min-h-0 flex-1 overflow-y-auto" aria-label="Obras">
        {loading ? (
          // Shaped like the list it stands in for: the status square, the name over its
          // capture and progress, and the head count on the right.
          <ul aria-hidden className="flex flex-col gap-0.5">
            {SKELETON_NAME_WIDTHS.map((width, index) => (
              <li key={index} className="flex items-start gap-2.5 px-2.5 py-2">
                <Skeleton className="mt-1.5 size-2 shrink-0 rounded-[2px]" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="flex h-5 items-center">
                    <Skeleton className={cn('h-3', width)} />
                  </span>
                  <span className="flex h-4 items-center">
                    <Skeleton className="h-2.5 w-28" />
                  </span>
                </span>
                <span className="flex h-4 items-center pt-0.5">
                  <Skeleton className="h-2.5 w-3" />
                </span>
              </li>
            ))}
          </ul>
        ) : listed.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-10 text-center text-sm text-muted-foreground">
            <CheckCircle aria-hidden weight="fill" className="size-6 text-success" />
            {filter === 'pendientes' && query.trim() === ''
              ? 'Todas las obras están revisadas.'
              : 'Ninguna obra se llama así.'}
          </div>
        ) : (
          <ul className="flex flex-col gap-0.5">
            {listed.map((entry) => {
              const selected = entry.site.id === selectedId;
              return (
                <li key={entry.site.id}>
                  <button
                    type="button"
                    aria-current={selected ? 'true' : undefined}
                    onClick={() => onSelect(entry.site.id)}
                    className={cn(
                      'flex w-full items-start gap-2.5 px-2.5 py-2 text-left outline-none',
                      'hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50',
                      selected && 'bg-muted',
                    )}
                  >
                    <span
                      aria-hidden
                      className={cn(
                        'mt-1.5 size-2 shrink-0 rounded-[2px]',
                        STATUS_COLOR[entry.status],
                      )}
                    />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className={cn('truncate text-sm', selected && 'font-medium')}>
                        {entry.site.name}
                      </span>
                      <span className="truncate text-xs text-muted-foreground">
                        {entry.site.signatureCapture ? 'Celular' : 'Papel'} · {progressLabel(entry)}
                      </span>
                    </span>
                    <span
                      className="mt-0.5 text-xs text-muted-foreground tabular-nums"
                      title="Personas en la obra esta semana"
                    >
                      {entry.people}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </nav>
    </aside>
  );
}
