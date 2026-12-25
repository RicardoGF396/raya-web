import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router';
import {
  Buildings,
  CalendarPlus,
  CaretLeft,
  CaretRight,
  CheckCircle,
  Clock,
  DeviceMobile,
  SidebarSimple,
  UserCircle,
} from '@phosphor-icons/react';
import {
  Alert,
  AlertDescription,
  Button,
  ButtonGroup,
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
import { EmptyState } from '@/components/empty-state';
import { ApiError } from '@/lib/api-client';
import { formatWeekRange } from '@/lib/format';
import { WeekStatusBadge } from '@/features/weeks/week-status-badge';
import { BUSINESS_TIME_ZONE, mondayOf, shiftWeek, todayInMexico } from '@/lib/week';
import { useSites, useSupervisors } from '@/features/catalog/use-catalog';
import { AttendanceGrid, AttendanceGridSkeleton } from './attendance-grid';
import { AddPersonPopover } from './add-person-popover';
import { SitePanel, type SiteFilter } from './site-panel';
import { pendingFirst } from './site-progress';
import {
  buildChanges,
  cellKey,
  handAddedRow,
  violatingCells,
  type HandAddedPayLine,
  type PendingDay,
} from './matrix-model';
import {
  useAttendanceMatrix,
  useOpenWeek,
  useSaveAttendance,
  useSiteProgress,
  useSiteReview,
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
  // The open grid's "save what is typed": every move to another site or week goes through it, so
  // switching never drops a change and never has to be refused.
  const saver = useRef<(() => Promise<boolean>) | null>(null);
  const [moving, setMoving] = useState(false);
  const progress = useSiteProgress(
    week.data?.id,
    supervisorId === ALL_SUPERVISORS ? null : supervisorId,
  );
  const review = useSiteReview(week.data?.id);
  const [filter, setFilter] = useState<SiteFilter>('pendientes');
  const [panelOpen, setPanelOpen] = useState(() => readPanelOpen());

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
    ...(supervisors.data ?? []).map((supervisor) => ({
      value: supervisor.id,
      label: supervisor.name,
    })),
  ];
  const [slot, setSlot] = useState<HTMLDivElement | null>(null);
  const loadingPage = sites.isPending || week.isPending;
  // While the page loads the panel already takes its place, so the grid does not jump sideways
  // when the sites arrive.
  const showsPanel = loadingPage || (Boolean(week.data) && visibleSites.length > 0);
  // Only while a move is saving: two moves at once would race.
  const navigationLocked = moving;

  /// Saves what is typed on the open grid, then moves. A refused save keeps you where you are,
  /// with the cells it pointed at marked.
  const leaveThen = async (move: () => void | Promise<void>) => {
    if (moving) return;
    setMoving(true);
    try {
      if (saver.current && !(await saver.current())) return;
      await move();
    } finally {
      setMoving(false);
    }
  };
  const goToSite = (siteId: string) => void leaveThen(() => update({ obra: siteId }));

  const progressList = progress.data ?? [];
  const current = progressList.find((entry) => entry.site.id === site?.id);
  /// The site before or after this one in the list as shown, wrapping around.
  const neighbour = (step: 1 | -1): string | undefined => {
    const shown = filter === 'pendientes' ? pendingFirst(progressList) : progressList;
    const pool =
      current && !shown.includes(current)
        ? [...shown, current].sort((a, b) => a.site.name.localeCompare(b.site.name, 'es'))
        : shown;
    if (pool.length === 0) return undefined;
    const index = pool.findIndex((entry) => entry.site.id === site?.id);
    const next = pool[(index + step + pool.length) % pool.length];
    return next && next.site.id !== site?.id ? next.site.id : undefined;
  };

  const weekOpen = week.data?.status === 'open';
  const reviewAndNext = () =>
    void leaveThen(async () => {
      if (!site || !weekOpen) return;
      const others = pendingFirst(progressList).filter((entry) => entry.site.id !== site.id);
      const next =
        others.find((entry) => entry.site.name.localeCompare(site.name, 'es') > 0) ?? others[0];
      if (current?.status !== 'reviewed') {
        try {
          await review.mutateAsync({ siteId: site.id, reviewed: true });
        } catch (error) {
          toast.error(error instanceof Error ? error.message : 'No se pudo marcar la obra.');
          return;
        }
      }
      if (next) update({ obra: next.site.id });
      else toast.success('Todas las obras de la semana están revisadas.');
    });

  // J / K, or ⌥↓ / ⌥↑: the next or previous site. ⌘↵: reviewed, and on to the next one.
  const keys = useRef({ neighbour, goToSite, reviewAndNext });
  useEffect(() => {
    keys.current = { neighbour, goToSite, reviewAndNext };
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable], [role="dialog"]')) return;
      if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
        event.preventDefault();
        keys.current.reviewAndNext();
        return;
      }
      if (event.metaKey || event.ctrlKey) return;
      const step =
        event.key === 'j' || (event.altKey && event.key === 'ArrowDown')
          ? 1
          : event.key === 'k' || (event.altKey && event.key === 'ArrowUp')
            ? -1
            : null;
      if (step === null) return;
      const id = keys.current.neighbour(step);
      if (!id) return;
      event.preventDefault();
      keys.current.goToSite(id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const togglePanel = (open: boolean) => {
    setPanelOpen(open);
    try {
      localStorage.setItem(PANEL_KEY, open ? '1' : '0');
    } catch {
      // Private windows may refuse storage; the panel just opens next time.
    }
  };

  const filters = (
    <div className="flex items-center gap-2">
      {panelOpen || !showsPanel ? null : (
        <Button
          variant="outline"
          size="icon-sm"
          aria-label="Mostrar las obras"
          title="Mostrar las obras"
          onClick={() => togglePanel(true)}
        >
          <SidebarSimple aria-hidden />
        </Button>
      )}
      <ButtonGroup>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label="Semana anterior"
          disabled={navigationLocked}
          onClick={() => void leaveThen(() => update({ semana: shiftWeek(monday, -1) }))}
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
          onClick={() => void leaveThen(() => update({ semana: shiftWeek(monday, 1) }))}
        >
          <CaretRight aria-hidden />
        </Button>
      </ButtonGroup>
      {monday !== thisMonday ? (
        <Button
          variant="ghost"
          size="sm"
          disabled={navigationLocked}
          onClick={() => void leaveThen(() => update({ semana: null }))}
        >
          Esta semana
        </Button>
      ) : null}

      <Select
        items={supervisorItems}
        value={supervisorId}
        disabled={navigationLocked}
        onValueChange={(value) =>
          void leaveThen(() =>
            update({
              residente: value === ALL_SUPERVISORS || !value ? null : String(value),
              obra: null,
            }),
          )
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
    </div>
  );

  return (
    // Full width and flush to the top bar, like a spreadsheet: the shell pads every page by p-6
    // (1.5rem), and this one takes that padding back. The page keeps its grey, so the white grid
    // reads as a sheet and the space it does not use stays grey, as on the record tables.
    <div className="flex h-[calc(100%+3rem)] min-h-0 flex-col">
      {/* One bar for the whole page, mounted once, so its pickers keep their state while the
          grid loads. Below it, a row the open week fills with where it stands; empty, it hides. */}
      <Toolbar>
        {filters}
        {loadingPage ? (
          <Skeleton aria-hidden className="ml-auto h-7 w-52 shrink-0" />
        ) : site && weekOpen ? (
          <ReviewActions
            reviewed={current?.status === 'reviewed'}
            busy={moving || review.isPending}
            onUnmark={() => review.mutate({ siteId: site.id, reviewed: false })}
            onReviewAndNext={reviewAndNext}
          />
        ) : null}
      </Toolbar>
      <div
        ref={setSlot}
        className="flex h-11 shrink-0 items-center gap-2 overflow-x-auto border-b border-border bg-card px-4 empty:hidden"
      />

      <div className="flex min-h-0 flex-1">
        {showsPanel && panelOpen ? (
          <SitePanel
            progress={progressList}
            loading={loadingPage || progress.isPending}
            selectedId={site?.id}
            filter={filter}
            onFilterChange={setFilter}
            onSelect={goToSite}
            onCollapse={() => togglePanel(false)}
          />
        ) : null}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {loadingPage ? (
            <AttendanceSkeleton monday={monday} toolbarSlot={slot} />
          ) : sites.isError || week.isError ? (
            <div className="p-4">
              <Alert variant="destructive">
                <AlertDescription>{(sites.error ?? week.error)?.message}</AlertDescription>
              </Alert>
            </div>
          ) : !site ? (
            <EmptyState
              icon={<Buildings aria-hidden />}
              title="No hay obras que mostrar"
              description={
                supervisorId === ALL_SUPERVISORS
                  ? 'Da de alta una obra para capturar su asistencia.'
                  : 'Este residente no tiene obras activas.'
              }
            />
          ) : week.data === null ? (
            <EmptyState
              icon={<CalendarPlus aria-hidden />}
              title="Esta semana todavía no está abierta"
              description="Al abrirla, las obras que siguen en papel se llenan con lunes a viernes en 1, sábado en ½ y domingo en 0, en la obra donde estuvo cada quien. Después sólo marcas las excepciones."
            >
              <Button
                disabled={openWeek.isPending}
                onClick={() =>
                  openWeek.mutate(monday, {
                    onSuccess: (result) =>
                      toast.success(
                        result.created ? 'Semana abierta' : 'La semana ya estaba abierta',
                        {
                          description: result.created
                            ? `Se llenaron ${result.defaultDays.toLocaleString('es-MX')} días en las obras de papel.`
                            : undefined,
                        },
                      ),
                    onError: (error) => toast.error(error.message),
                  })
                }
              >
                {openWeek.isPending ? <Spinner /> : <CalendarPlus aria-hidden />}
                Abrir semana
              </Button>
            </EmptyState>
          ) : (
            <SiteWeek
              key={`${week.data.id}|${site.id}`}
              week={week.data}
              siteId={site.id}
              toolbarSlot={slot}
              saver={saver}
            />
          )}
        </div>
      </div>
    </div>
  );
}

const PANEL_KEY = 'raya:asistencia:obras';

function readPanelOpen(): boolean {
  try {
    return localStorage.getItem(PANEL_KEY) !== '0';
  } catch {
    return true;
  }
}

/// Marking the open site as reviewed and moving on: the step Normis repeats thirty times a week.
function ReviewActions({
  reviewed,
  busy,
  onUnmark,
  onReviewAndNext,
}: {
  reviewed: boolean;
  busy: boolean;
  onUnmark: () => void;
  onReviewAndNext: () => void;
}) {
  return (
    <div className="ml-auto flex shrink-0 items-center gap-2 pl-2">
      {reviewed ? (
        <Button
          variant="ghost"
          size="sm"
          disabled={busy}
          onClick={onUnmark}
          title="Quitar la marca: la obra vuelve a pendientes"
        >
          <CheckCircle aria-hidden weight="fill" className="text-success" />
          Revisada
        </Button>
      ) : null}
      <Button size="sm" disabled={busy} onClick={onReviewAndNext}>
        {busy ? <Spinner /> : <CheckCircle aria-hidden />}
        {reviewed ? 'Siguiente pendiente' : 'Revisada y siguiente'}
        <KbdGroup className="ml-1 opacity-70">
          <Kbd>⌘</Kbd>
          <Kbd>↵</Kbd>
        </KbdGroup>
      </Button>
    </div>
  );
}

/// The page's one bar: what is shown, its status and what can be done to it.
function Toolbar({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-12 shrink-0 items-center gap-2 overflow-x-auto border-b border-border bg-card px-4">
      {children}
    </div>
  );
}

/// A chip in the bar, like a sort or filter pill: a quiet label and its value.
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
  // Closed: the badge beside it says so.
  if (week.status === 'closed') return null;
  if (week.pastCutoff) {
    return (
      <Chip icon={<Clock aria-hidden />} title="Lo que guardes ahora queda marcado como tardío.">
        <span aria-hidden className="size-1.5 rounded-full bg-warning" />
        Pasó el corte{' '}
        <span className="font-medium text-foreground">{cutoffLabel(week.cutoffAt)}</span>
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
  toolbarSlot,
  saver,
}: {
  week: Week;
  siteId: string;
  /// Where in the page's one bar the week puts its status and actions.
  toolbarSlot: HTMLElement | null;
  /// Where the grid leaves its "save what is typed" for the page to call before moving away.
  saver: MutableRefObject<(() => Promise<boolean>) | null>;
}) {
  const [scrolled, setScrolled] = useState(false);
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
    () =>
      new Set(
        added
          .map((row) => row.payLineId)
          .filter((id) => !matrix.data?.rows.some((row) => row.payLineId === id)),
      ),
    [added, matrix.data],
  );
  const changes = useMemo(() => buildChanges(rows, pending, siteId), [rows, pending, siteId]);
  const dirty = changes.length > 0;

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

  /// Saves what is typed. True when there was nothing to save or it saved; false when refused.
  const saveNow = useCallback(async (): Promise<boolean> => {
    if (!dirty) return true;
    try {
      const result = await save.mutateAsync(changes);
      setPending(new Map());
      setViolations(new Set());
      toast.success(result.saved === 1 ? 'Se guardó 1 día' : `Se guardaron ${result.saved} días`, {
        description: result.late
          ? 'Llegaron después del corte, así que quedan marcados como tardíos.'
          : undefined,
      });
      return true;
    } catch (error) {
      if (error instanceof ApiError && error.code === 'day_value_exceeded') {
        setViolations(violatingCells(error.details));
      }
      toast.error(error instanceof Error ? error.message : 'No se pudo guardar.');
      return false;
    }
  }, [changes, dirty, save]);

  useEffect(() => {
    saver.current = saveNow;
    return () => {
      if (saver.current === saveNow) saver.current = null;
    };
  }, [saver, saveNow]);

  const submit = useCallback(() => {
    if (save.isPending) return;
    void saveNow();
  }, [save.isPending, saveNow]);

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
    return <AttendanceSkeleton monday={week.startsOn} toolbarSlot={toolbarSlot} />;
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
  const addRow = (line: HandAddedPayLine) =>
    setAdded((current) => [...current, handAddedRow(line, data.dates)]);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {toolbarSlot
        ? createPortal(
            <>
              <WeekStatusBadge status={week.status} />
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
            </>,
            toolbarSlot,
          )
        : null}

      {rows.length === 0 ? (
        <EmptyState
          icon={<UserCircle aria-hidden />}
          title="Nadie está en esta obra esta semana"
          description="Busca a quien haya trabajado aquí y agrégalo a la lista."
        >
          <AddPersonPopover present={new Set()} disabled={readOnly} onAdd={addRow} />
        </EmptyState>
      ) : (
        // The design system's Table wraps itself in an overflow-x container it does not let us style.
        // That container is what scrolls, so the header can only stay put if it scrolls both ways and
        // fills the space left — hence reaching into it here.
        // TODO(rgf-ds): let Table take a container className, or drop the wrapper (DS-10).
        // It does not grow: below the last row the page's grey shows. Scroll events do not bubble,
        // so the capture phase is what hears the container scroll sideways.
        <div
          className="flex min-h-0 flex-col [&_[data-slot=table-container]]:min-h-0 [&_[data-slot=table-container]]:overflow-auto"
          onScrollCapture={(event) => setScrolled((event.target as HTMLElement).scrollLeft > 0)}
        >
          <AttendanceGrid
            dates={data.dates}
            rows={rows}
            handAdded={handAdded}
            pending={pending}
            violations={violations}
            readOnly={readOnly}
            scrolled={scrolled}
            onSetDay={setDay}
            onSetOvertime={setOvertime}
          />
        </div>
      )}

      {dirty ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-6 z-40 flex justify-center">
          <div
            role="status"
            className="pointer-events-auto flex items-center gap-3 rounded-lg border border-border bg-white px-4 py-2 shadow-lg"
          >
            <span className="text-sm">
              {changes.length === 1
                ? '1 cambio sin guardar'
                : `${changes.length} cambios sin guardar`}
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

/**
 * The page below the bar while the grid loads, laid out as it will be: the status row's chips and
 * the grid itself, with its real header and rows of the same height.
 */
function AttendanceSkeleton({
  monday,
  toolbarSlot,
}: {
  monday: string;
  toolbarSlot: HTMLElement | null;
}) {
  const dates = Array.from({ length: 7 }, (_, index) => addDays(monday, index));
  return (
    <div role="status" aria-label="Cargando la asistencia" className="flex min-h-0 flex-1 flex-col">
      {toolbarSlot
        ? createPortal(
            <span aria-hidden className="flex w-full items-center gap-2">
              <Skeleton className="h-6 w-24" />
              <Skeleton className="h-7 w-36" />
              <Skeleton className="ml-auto hidden h-5 w-52 lg:block" />
            </span>,
            toolbarSlot,
          )
        : null}
      <div className="flex min-h-0 flex-col overflow-hidden">
        <AttendanceGridSkeleton dates={dates} />
      </div>
    </div>
  );
}

function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
