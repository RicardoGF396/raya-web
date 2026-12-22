import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import {
  ArrowLeftIcon,
  ArrowsClockwise,
  Briefcase,
  Buildings,
  CalendarCheck,
  Clock,
  CurrencyDollar,
  Envelope,
  Hash,
  Lock,
  Tag,
  User,
} from '@phosphor-icons/react';
import {
  Alert,
  AlertDescription,
  Button,
  buttonVariants,
  DropdownMenuItem,
  Skeleton,
  Tabs,
  TabsList,
  TabsTrigger,
} from 'rgf-ds';
import { EntityAvatar } from '@/components/entity-avatar';
import {
  RecordTable,
  RecordTableSkeleton,
  type RecordColumn,
} from '@/components/record-table/record-table';
import { formatCents, formatCentsAsPesos, formatDayValue, formatWeekRange } from '@/lib/format';
import { useWorkerSheet } from '@/features/people/use-worker-sheet';
import { CloseWeekDialog } from './close-week-dialog';
import { PayItemDialog } from './pay-item-dialog';
import { PayItemsTab } from './pay-items-section';
import { useWeekPayroll, type PersonPay, type SiteCost, type WeekPayroll } from './use-weeks';
import { WeekStatusBadge } from './week-status-badge';

type WeekTab = 'personas' | 'obras' | 'conceptos';
const TAB_LABEL: Record<WeekTab, string> = {
  personas: 'Personas',
  obras: 'Por obra',
  conceptos: 'Conceptos',
};

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const personSum = (person: PersonPay, pick: (line: PersonPay['lines'][number]) => number) =>
  sum(person.lines.map(pick));

/// A signed amount for a column that can go either way: concepts, adjustments.
const signedCents = (cents: number) => (cents === 0 ? '—' : formatCents(cents));

/** Sprint 4: one week's payroll by person and by site, and closing it. */
export function WeekPayrollPage() {
  const { id = '' } = useParams();
  const { data: payroll, isPending, isError } = useWeekPayroll(id);
  const sheet = useWorkerSheet();
  const [closing, setClosing] = useState(false);
  const [addingTo, setAddingTo] = useState<PersonPay | null>(null);
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const requested = params.get('vista');
  const tab: WeekTab = requested && requested in TAB_LABEL ? (requested as WeekTab) : 'personas';
  const setTab = (next: WeekTab) =>
    setParams(
      (current) => {
        const updated = new URLSearchParams(current);
        updated.set('vista', next);
        return updated;
      },
      { replace: true },
    );

  if (isPending) {
    // The page's own shape while the week loads: its title, then the table.
    return (
      <div className="flex w-full flex-col gap-6" aria-busy>
        <header className="flex flex-col gap-3">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-8 w-72" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </header>
        <RecordTableSkeleton columns={6} metrics={4} />
      </div>
    );
  }
  if (isError || !payroll) {
    return (
      <Alert variant="destructive">
        <AlertDescription>No pudimos cargar esta semana.</AlertDescription>
      </Alert>
    );
  }

  const { week } = payroll;
  const open = week.status === 'open';
  const siteNames = new Map(
    payroll.sites.flatMap((site) =>
      site.siteId && site.siteName ? [[site.siteId, site.siteName]] : [],
    ),
  );
  const missingWage = new Set(
    payroll.warnings
      .filter((warning) => warning.code === 'missing_wage')
      .map((warning) => warning.payLineId),
  );

  const columns: RecordColumn<PersonPay>[] = [
    {
      key: 'puesto',
      label: 'Puesto',
      icon: <Briefcase aria-hidden />,
      width: 200,
      cell: (person) => person.lines.map((line) => line.position).join(', '),
      sort: (person) => person.lines[0]?.position ?? '',
    },
    {
      key: 'dias',
      label: 'Días',
      icon: <Hash aria-hidden />,
      align: 'right',
      width: 110,
      total: (rows) =>
        formatDayValue(
          rows.reduce((sum, person) => sum + personSum(person, (line) => line.days), 0),
        ),
      cellClass: 'tabular-nums',
      cell: (person) => formatDayValue(personSum(person, (line) => line.days)),
      sort: (person) => personSum(person, (line) => line.days),
    },
    {
      key: 'sueldo',
      label: 'Sueldo',
      icon: <CurrencyDollar aria-hidden />,
      align: 'right',
      total: (rows) =>
        formatCents(
          rows.reduce((sum, person) => sum + personSum(person, (line) => line.wageCents), 0),
        ),
      cellClass: 'tabular-nums',
      cell: (person) =>
        person.lines.some((line) => missingWage.has(line.payLineId)) ? (
          <span className="text-warning">Sin sueldo</span>
        ) : (
          formatCents(personSum(person, (line) => line.wageCents))
        ),
      sort: (person) => personSum(person, (line) => line.wageCents),
    },
    {
      key: 'extras',
      label: 'Horas extra',
      icon: <Clock aria-hidden />,
      align: 'right',
      total: (rows) =>
        signedCents(
          rows.reduce((sum, person) => sum + personSum(person, (line) => line.overtimeCents), 0),
        ),
      cellClass: 'tabular-nums',
      cell: (person) => signedCents(personSum(person, (line) => line.overtimeCents)),
      sort: (person) => personSum(person, (line) => line.overtimeCents),
    },
    {
      key: 'conceptos',
      label: 'Conceptos',
      icon: <Tag aria-hidden />,
      align: 'right',
      total: (rows) =>
        signedCents(
          rows.reduce((sum, person) => sum + personSum(person, (line) => line.payItemsCents), 0),
        ),
      cellClass: 'tabular-nums',
      cell: (person) => signedCents(personSum(person, (line) => line.payItemsCents)),
      sort: (person) => personSum(person, (line) => line.payItemsCents),
    },
    {
      key: 'ajustes',
      label: 'Ajustes',
      icon: <ArrowsClockwise aria-hidden />,
      align: 'right',
      total: (rows) =>
        signedCents(
          rows.reduce((sum, person) => sum + personSum(person, (line) => line.adjustmentsCents), 0),
        ),
      cellClass: 'tabular-nums',
      cell: (person) => signedCents(personSum(person, (line) => line.adjustmentsCents)),
      sort: (person) => personSum(person, (line) => line.adjustmentsCents),
    },
    {
      key: 'total',
      label: 'Total',
      icon: <CurrencyDollar aria-hidden />,
      align: 'right',
      total: (rows) => formatCents(rows.reduce((sum, person) => sum + person.totalCents, 0)),
      cellClass: 'tabular-nums',
      cell: (person) => formatCents(person.totalCents),
      sort: (person) => person.totalCents,
    },
    {
      key: 'sobre',
      label: 'Sobre',
      icon: <Envelope aria-hidden />,
      align: 'right',
      total: (rows) =>
        formatCentsAsPesos(rows.reduce((sum, person) => sum + person.envelopeCents, 0)),
      cellClass: 'tabular-nums font-medium',
      cell: (person) => (
        <span className={person.totalCents < 0 ? 'text-destructive' : undefined}>
          {formatCentsAsPesos(person.envelopeCents)}
        </span>
      ),
      sort: (person) => person.envelopeCents,
    },
  ];

  return (
    <div className="flex w-full flex-col">
      <header className="flex flex-col gap-3">
        {/* <Link
          to="/semanas"
          className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft aria-hidden className="size-3.5" />
          Semanas
        </Link> */}
        <div className="flex flex-wrap items-end justify-between gap-4 bg-white px-5 py-3">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <Button onClick={() => navigate('/semanas')} variant="outline" size="icon">
                <ArrowLeftIcon />
              </Button>
              <h1 className="text-base font-medium text-slate-800">
                {formatWeekRange(week.startsOn)}
              </h1>
              <WeekStatusBadge status={week.status} />
            </div>
            {/* <p className="text-sm text-muted-foreground">
              {week.status === 'closed'
                ? `Cerrada el ${payroll.closedAt ? formatShortDate(payroll.closedAt) : '—'}. Así se pagó: las correcciones van como ajuste en la semana siguiente.`
                : 'Preliminar: los montos cambian con cada captura hasta que se cierre la semana.'}
            </p> */}
          </div>
          {week.status === 'closed' ? (
            // A link, not a button: it goes somewhere, and reads as a link to a screen reader.
            <Link
              to={`/semanas/${week.id}/sabado`}
              className={buttonVariants({ variant: 'outline', size: 'sm' })}
            >
              Confirmar el sábado
            </Link>
          ) : (
            <Button size="sm" onClick={() => setClosing(true)}>
              <Lock aria-hidden />
              Cerrar semana
            </Button>
          )}
        </div>
      </header>

      <Tabs value={tab} onValueChange={(value) => setTab(value as WeekTab)}>
        <div className="flex h-11 shrink-0 items-end border-y border-border bg-card px-4">
          <TabsList variant="line" className="h-full">
            {(Object.keys(TAB_LABEL) as WeekTab[]).map((key) => (
              <TabsTrigger key={key} value={key}>
                {TAB_LABEL[key]}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
      </Tabs>

      {/* Only the open tab is mounted: Conceptos loads its own list. */}
      {tab === 'personas' ? (
        <RecordTable<PersonPay>
          metrics={metrics(payroll)}
          hidePeriodFilter
          filterItems={{ todas: 'Todas', ajustes: 'Con ajustes', sinSueldo: 'Sin sueldo' }}
          matchesFilter={(person, filter) =>
            filter === 'ajustes'
              ? person.lines.some((line) => line.adjustmentsCents !== 0)
              : filter === 'sinSueldo'
                ? person.lines.some((line) => missingWage.has(line.payLineId))
                : true
          }
          matchesSearch={(person, query) =>
            `${person.workerName} ${person.alias ?? ''} ${person.lines.map((line) => line.position).join(' ')}`
              .toLowerCase()
              .includes(query.toLowerCase())
          }
          searchPlaceholder="Buscar por persona o puesto…"
          primaryHeader="Persona"
          primaryIcon={<User aria-hidden />}
          primaryCell={(person) => (
            <span className="flex items-center gap-2">
              <EntityAvatar seed={person.workerId} kind="person" size="sm" className="shrink-0" />
              <span className="truncate">{person.workerName}</span>
              {person.alias ? (
                <span className="truncate text-xs font-normal text-muted-foreground">
                  {person.alias}
                </span>
              ) : null}
            </span>
          )}
          primarySort={(person) => person.workerName}
          onPrimaryOpen={(person) => sheet.open(person.workerId)}
          columns={columns}
          rows={payroll.people}
          getRowId={(person) => person.workerId}
          rowActions={
            open
              ? (person) => (
                  <DropdownMenuItem onClick={() => setAddingTo(person)}>
                    Agregar concepto
                  </DropdownMenuItem>
                )
              : undefined
          }
          entityPlural="personas"
          storageKey="nomina-semana"
        />
      ) : null}
      {tab === 'obras' ? <SiteTable sites={payroll.sites} /> : null}
      {tab === 'conceptos' ? <PayItemsTab weekId={week.id} editable={open} /> : null}

      {/* Mounted only while open: it loads the sites list, and starts blank every time. */}
      {open && addingTo ? (
        <PayItemDialog
          weekId={week.id}
          person={addingTo}
          siteNames={siteNames}
          onClose={() => setAddingTo(null)}
        />
      ) : null}
      {open ? (
        <CloseWeekDialog
          weekId={week.id}
          startsOn={week.startsOn}
          open={closing}
          onOpenChange={setClosing}
        />
      ) : null}
    </div>
  );
}

function metrics(payroll: WeekPayroll) {
  return [
    { label: 'Nómina', value: formatCents(payroll.totals.payrollCents), spark: [] },
    { label: 'Sobres', value: formatCentsAsPesos(payroll.totals.envelopesCents), spark: [] },
    {
      label: 'Efectivo a retirar',
      value: formatCentsAsPesos(payroll.totals.cashToWithdrawCents),
      spark: [],
    },
    { label: 'Personas', value: String(payroll.people.length), spark: [] },
  ];
}

/// BR-13: what each site cost. Payroll here adds up exactly to the people's totals.
function SiteTable({ sites }: { sites: SiteCost[] }) {
  const columns: RecordColumn<SiteCost>[] = [
    {
      key: 'residente',
      label: 'Residente',
      icon: <User aria-hidden />,
      width: 200,
      cell: (site) => site.supervisorName ?? '—',
      sort: (site) => site.supervisorName ?? '',
    },
    {
      key: 'dias',
      label: 'Días',
      icon: <CalendarCheck aria-hidden />,
      align: 'right',
      width: 110,
      cell: (site) => formatDayValue(site.days),
      sort: (site) => site.days,
      total: (shown) => formatDayValue(sum(shown.map((site) => site.days))),
    },
    {
      key: 'nomina',
      label: 'Nómina',
      icon: <CurrencyDollar aria-hidden />,
      align: 'right',
      width: 150,
      cell: (site) => formatCents(site.payrollCents),
      sort: (site) => site.payrollCents,
      total: (shown) => formatCents(sum(shown.map((site) => site.payrollCents))),
    },
    {
      key: 'gastos',
      label: 'Gastos',
      icon: <Tag aria-hidden />,
      align: 'right',
      width: 150,
      cell: (site) => signedCents(site.expensesCents),
      sort: (site) => site.expensesCents,
      total: (shown) => signedCents(sum(shown.map((site) => site.expensesCents))),
    },
    {
      key: 'costo',
      label: 'Costo',
      icon: <CurrencyDollar aria-hidden />,
      align: 'right',
      width: 160,
      cellClass: 'font-medium',
      cell: (site) => formatCents(site.costCents),
      sort: (site) => site.costCents,
      total: (shown) => formatCents(sum(shown.map((site) => site.costCents))),
    },
  ];

  return (
    <RecordTable<SiteCost>
      metrics={[
        {
          label: 'Nómina',
          value: formatCents(sum(sites.map((site) => site.payrollCents))),
          spark: [],
        },
        {
          label: 'Gastos de obra',
          value: formatCents(sum(sites.map((site) => site.expensesCents))),
          spark: [],
        },
        {
          label: 'Costo de las obras',
          value: formatCents(sum(sites.map((site) => site.costCents))),
          spark: [],
        },
        { label: 'Obras', value: String(sites.filter((site) => site.siteId).length), spark: [] },
      ]}
      filterItems={{ todas: 'Todas', conGastos: 'Con gastos' }}
      matchesFilter={(site, filter) => (filter === 'conGastos' ? site.expensesCents !== 0 : true)}
      matchesSearch={(site, query) =>
        `${site.siteName ?? 'Sin obra'} ${site.supervisorName ?? ''}`
          .toLowerCase()
          .includes(query.toLowerCase())
      }
      searchPlaceholder="Buscar obra o residente…"
      primaryHeader="Obra"
      primaryIcon={<Buildings aria-hidden />}
      primaryCell={(site) => site.siteName ?? 'Sin obra'}
      primarySort={(site) => site.siteName ?? ''}
      defaultSort={{ key: 'costo', dir: 'desc' }}
      columns={columns}
      rows={sites}
      getRowId={(site) => site.siteId ?? 'none'}
      entityPlural="obras"
      storageKey="semana-obras"
      emptyDescription="Todavía no hay nada capturado esta semana."
    />
  );
}
