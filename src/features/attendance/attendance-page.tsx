import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { Buildings, CalendarPlus, CaretLeft, CaretRight, Clock, DeviceMobile, Lock, UserCircle } from '@phosphor-icons/react';
import {
  Alert,
  AlertDescription,
  Button,
  ButtonGroup,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  Kbd,
  KbdGroup,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Spinner,
  toast,
} from 'rgf-ds';
import { ApiError } from '@/lib/api-client';
import { formatWeekRange } from '@/lib/format';
import { BUSINESS_TIME_ZONE, mondayOf, shiftWeek, todayInMexico } from '@/lib/week';
import { useSites, useSupervisors } from '@/features/catalog/use-catalog';
import { AttendanceGrid } from './attendance-grid';
import { AddPersonPopover } from './add-person-popover';
import { buildChanges, cellKey, handAddedRow, violatingCells, type HandAddedPayLine, type PendingDay } from './matrix-model';
import {
  useAttendanceMatrix,
  useOpenWeek,
  useSaveAttendance,
  useWeek,
  type AttendanceMatrix,
  type MatrixCell,
  type MatrixRow,
  type Week,
} from './use-attendance';

const ALL_SUPERVISORS = 'todos';

const cutoffLabel = (iso: string) =>
  new Intl.DateTimeFormat('es-MX', {
    timeZone: BUSINESS_TIME_ZONE,
    weekday: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(iso));

/**
 * Asistencia (sprint 3): the week of one site, captured by marking only the exceptions.
 *
 * Week, residente and obra live in the URL, so a link opens the same grid and the back button
 * walks through what was looked at.
 */
export function AttendancePage() {
  const [params, setParams] = useSearchParams();
  const monday = mondayOf(params.get('semana') ?? todayInMexico());
  const thisMonday = mondayOf(todayInMexico());
  const supervisorId = params.get('residente') ?? ALL_SUPERVISORS;

  const sites = useSites();
  const supervisors = useSupervisors();
  const week = useWeek(monday);
  const openWeek = useOpenWeek();
  const [dirty, setDirty] = useState(false);

  const visibleSites = useMemo(
    () =>
      (sites.data ?? [])
        .filter((site) => supervisorId === ALL_SUPERVISORS || site.supervisor?.id === supervisorId)
        .sort((a, b) => a.name.localeCompare(b.name, 'es')),
    [sites.data, supervisorId],
  );
  const requestedSite = params.get('obra');
  const site = visibleSites.find((candidate) => candidate.id === requestedSite) ?? visibleSites[0];

  const update = (changes: Record<string, string | null>) =>
    setParams((current) => {
      const next = new URLSearchParams(current);
      for (const [key, value] of Object.entries(changes)) {
        if (value === null) next.delete(key);
        else next.set(key, value);
      }
      return next;
    });

  const supervisorItems = [
    { value: ALL_SUPERVISORS, label: 'Todos los residentes' },
    ...(supervisors.data ?? []).map((supervisor) => ({ value: supervisor.id, label: supervisor.name })),
  ];
  const siteItems = visibleSites.map((candidate) => ({ value: candidate.id, label: candidate.name }));
  // Switching away would drop what has been typed; save or discard first.
  const navigationLocked = dirty;
  const lockedHint = navigationLocked ? 'Guarda o descarta los cambios antes de cambiar de semana u obra.' : undefined;

  return (
    // Full width and flush to the top bar, like a spreadsheet: the shell pads every page by p-6
    // (1.5rem), and this one takes that padding back. If more pages go full width, the shell
    // should offer a flush layout instead of each page undoing its padding.
    <div className="-m-6 flex h-[calc(100%+3rem)] min-h-0 flex-col">
      <div className="flex h-14 shrink-0 items-center gap-2 border-b border-border px-4" title={lockedHint}>
        <ButtonGroup>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Semana anterior"
            disabled={navigationLocked}
            onClick={() => update({ semana: shiftWeek(monday, -1) })}
          >
            <CaretLeft aria-hidden />
          </Button>
          <Button variant="outline" size="sm" disabled className="min-w-60 disabled:opacity-100">
            {formatWeekRange(monday)}
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Semana siguiente"
            disabled={navigationLocked}
            onClick={() => update({ semana: shiftWeek(monday, 1) })}
          >
            <CaretRight aria-hidden />
          </Button>
        </ButtonGroup>
        {monday !== thisMonday ? (
          <Button variant="ghost" size="sm" disabled={navigationLocked} onClick={() => update({ semana: null })}>
            Esta semana
          </Button>
        ) : null}

        <Select
          items={supervisorItems}
          value={supervisorId}
          disabled={navigationLocked}
          onValueChange={(value) =>
            update({ residente: value === ALL_SUPERVISORS || !value ? null : String(value), obra: null })
          }
        >
          <SelectTrigger size="sm" aria-label="Residente" className="min-w-48">
            <UserCircle aria-hidden className="text-muted-foreground" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {supervisorItems.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          items={siteItems}
          value={site?.id ?? null}
          disabled={navigationLocked || siteItems.length === 0}
          onValueChange={(value) => update({ obra: value ? String(value) : null })}
        >
          <SelectTrigger size="sm" aria-label="Obra" className="min-w-56">
            <Buildings aria-hidden className="text-muted-foreground" />
            <SelectValue placeholder="Sin obras" />
          </SelectTrigger>
          <SelectContent>
            {siteItems.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {sites.isPending || week.isPending ? (
        <div className="p-4">
          <Skeleton className="h-96 w-full" />
        </div>
      ) : sites.isError || week.isError ? (
        <div className="p-4">
          <Alert variant="destructive">
            <AlertDescription>{(sites.error ?? week.error)?.message}</AlertDescription>
          </Alert>
        </div>
      ) : !site ? (
        <Empty className="flex-1">
          <EmptyHeader>
            <EmptyTitle>No hay obras que mostrar</EmptyTitle>
            <EmptyDescription>
              {supervisorId === ALL_SUPERVISORS
                ? 'Da de alta una obra para capturar su asistencia.'
                : 'Este residente no tiene obras activas.'}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : week.data === null ? (
        <Empty className="flex-1">
          <EmptyHeader>
            <EmptyTitle>Esta semana todavía no está abierta</EmptyTitle>
            <EmptyDescription>
              Al abrirla, las obras que siguen en papel se llenan con lunes a viernes en 1, sábado en ½ y domingo
              en 0, en la obra donde estuvo cada quien. Después sólo marcas las excepciones.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button
              disabled={openWeek.isPending}
              onClick={() =>
                openWeek.mutate(monday, {
                  onSuccess: (result) =>
                    toast.success(result.created ? 'Semana abierta' : 'La semana ya estaba abierta', {
                      description: result.created
                        ? `Se llenaron ${result.defaultDays.toLocaleString('es-MX')} días en las obras de papel.`
                        : undefined,
                    }),
                  onError: (error) => toast.error(error.message),
                })
              }
            >
              {openWeek.isPending ? <Spinner /> : <CalendarPlus aria-hidden />}
              Abrir semana
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <SiteWeek key={`${week.data.id}|${site.id}`} week={week.data} siteId={site.id} onDirtyChange={setDirty} />
      )}
    </div>
  );
}

/// A chip in the second toolbar row, like a sort or filter pill: a quiet label and its value.
function Chip({ icon, children, title }: { icon: ReactNode; children: ReactNode; title?: string }) {
  return (
    <span
      title={title}
      className="inline-flex h-7 items-center gap-1.5 rounded-md border border-border px-2 text-[0.8rem] text-muted-foreground [&>svg]:size-3.5"
    >
      {icon}
      {children}
    </span>
  );
}

function WeekStatus({ week }: { week: Week }) {
  if (week.status === 'closed') {
    return (
      <Chip icon={<Lock aria-hidden />} title="Las correcciones van como ajuste en la semana siguiente.">
        <span className="font-medium text-foreground">Semana cerrada</span>
      </Chip>
    );
  }
  if (week.pastCutoff) {
    return (
      <Chip icon={<Clock aria-hidden />} title="Lo que guardes ahora queda marcado como tardío.">
        <span aria-hidden className="size-1.5 rounded-full bg-warning" />
        Pasó el corte <span className="font-medium text-foreground">{cutoffLabel(week.cutoffAt)}</span>
      </Chip>
    );
  }
  return (
    <Chip icon={<Clock aria-hidden />}>
      Corte <span className="font-medium text-foreground">{cutoffLabel(week.cutoffAt)}</span>
    </Chip>
  );
}

/**
 * One site's grid for one week, with what has been typed and not saved yet. Keyed by week and site
 * in the parent, so switching either starts clean instead of carrying edits across.
 */
function SiteWeek({
  week,
  siteId,
  onDirtyChange,
}: {
  week: Week;
  siteId: string;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const matrix = useAttendanceMatrix(week.id, siteId);
  const save = useSaveAttendance(week.id);
  const [pending, setPending] = useState(() => new Map<string, PendingDay>());
  const [violations, setViolations] = useState<ReadonlySet<string>>(() => new Set());
  const [added, setAdded] = useState<MatrixRow[]>([]);

  const readOnly = week.status === 'closed';
  const rows = useMemo(() => {
    const listed = matrix.data?.rows ?? [];
    const listedIds = new Set(listed.map((row) => row.payLineId));
    // Once saved, someone added by hand comes back from the API as an ordinary row.
    return [...listed, ...added.filter((row) => !listedIds.has(row.payLineId))];
  }, [matrix.data, added]);
  const handAdded = useMemo(
    () => new Set(added.map((row) => row.payLineId).filter((id) => !matrix.data?.rows.some((row) => row.payLineId === id))),
    [added, matrix.data],
  );
  const changes = useMemo(() => buildChanges(rows, pending, siteId), [rows, pending, siteId]);
  const dirty = changes.length > 0;

  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange(false), [onDirtyChange]);

  // Closing the tab with unsaved days asks first.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const setDay = useCallback((row: MatrixRow, cell: MatrixCell, value: PendingDay['value']) => {
    setPending((current) => {
      const next = new Map(current);
      const key = cellKey(row.payLineId, cell.date);
      next.set(key, { ...current.get(key), value });
      return next;
    });
    setViolations(new Set());
  }, []);

  const setOvertime = useCallback((row: MatrixRow, cell: MatrixCell, cents: number) => {
    setPending((current) => {
      const next = new Map(current);
      const key = cellKey(row.payLineId, cell.date);
      const value = (current.get(key)?.value ?? cell.value ?? 0) as PendingDay['value'];
      next.set(key, { value, overtimeCents: cents });
      return next;
    });
  }, []);

  const submit = useCallback(() => {
    if (!dirty || save.isPending) return;
    save.mutate(changes, {
      onSuccess: (result) => {
        setPending(new Map());
        setViolations(new Set());
        toast.success(result.saved === 1 ? 'Se guardó 1 día' : `Se guardaron ${result.saved} días`, {
          description: result.late ? 'Llegaron después del corte, así que quedan marcados como tardíos.' : undefined,
        });
      },
      onError: (error) => {
        if (error instanceof ApiError && error.code === 'day_value_exceeded') {
          setViolations(violatingCells(error.details));
        }
        toast.error(error.message);
      },
    });
  }, [changes, dirty, save]);

  // ⌘S / Ctrl+S saves, as in the spreadsheet this replaces.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        submit();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [submit]);

  if (matrix.isPending) {
    return (
      <div className="p-4">
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }
  if (matrix.isError) {
    return (
      <div className="p-4">
        <Alert variant="destructive">
          <AlertDescription>{matrix.error.message}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const data: AttendanceMatrix = matrix.data;
  const addRow = (line: HandAddedPayLine) => setAdded((current) => [...current, handAddedRow(line, data.dates)]);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div className="flex h-12 shrink-0 items-center gap-2 border-b border-border px-4">
        <WeekStatus week={week} />
        {data.site.signatureCapture ? (
          <Chip
            icon={<DeviceMobile aria-hidden />}
            title="Esta obra registra con firma desde el celular, así que no recibe días por omisión. Aquí puedes corregirlos."
          >
            Captura en celular
          </Chip>
        ) : null}
        <span className="ml-auto hidden items-center gap-1.5 text-[0.8rem] text-muted-foreground lg:flex">
          <KbdGroup>
            <Kbd>1</Kbd>
            <Kbd>5</Kbd>
            <Kbd>0</Kbd>
          </KbdGroup>
          marcan el día ·
          <KbdGroup>
            <Kbd>⌘</Kbd>
            <Kbd>S</Kbd>
          </KbdGroup>
          guarda
        </span>
        <AddPersonPopover
          present={new Set(rows.map((row) => row.payLineId))}
          disabled={readOnly}
          onAdd={addRow}
        />
      </div>

      {rows.length === 0 ? (
        <Empty className="flex-1">
          <EmptyHeader>
            <EmptyTitle>Nadie está en esta obra esta semana</EmptyTitle>
            <EmptyDescription>Agrega a quien haya trabajado aquí con el botón de arriba.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        // The design system's Table wraps itself in an overflow-x container it does not let us style.
        // That container is what scrolls, so the header can only stay put if it scrolls both ways and
        // fills the space left — hence reaching into it here.
        // TODO(rgf-ds): let Table take a container className, or drop the wrapper (DS-10).
        <div className="min-h-0 flex-1 [&_[data-slot=table-container]]:h-full [&_[data-slot=table-container]]:overflow-auto">
          <AttendanceGrid
            dates={data.dates}
            rows={rows}
            handAdded={handAdded}
            pending={pending}
            violations={violations}
            readOnly={readOnly}
            onSetDay={setDay}
            onSetOvertime={setOvertime}
          />
        </div>
      )}

      {dirty ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-6 z-40 flex justify-center">
          <div
            role="status"
            className="pointer-events-auto flex items-center gap-3 rounded-lg border border-border bg-background px-4 py-2 shadow-lg"
          >
            <span className="text-sm">
              {changes.length === 1 ? '1 cambio sin guardar' : `${changes.length} cambios sin guardar`}
            </span>
            <Button
              variant="ghost"
              size="sm"
              disabled={save.isPending}
              onClick={() => {
                setPending(new Map());
                setViolations(new Set());
              }}
            >
              Descartar
            </Button>
            <Button size="sm" disabled={save.isPending} onClick={submit}>
              {save.isPending ? <Spinner /> : null}
              Guardar
              <KbdGroup className="ml-1 opacity-70">
                <Kbd>⌘</Kbd>
                <Kbd>S</Kbd>
              </KbdGroup>
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
