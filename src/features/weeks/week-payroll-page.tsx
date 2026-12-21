import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft, Lock } from '@phosphor-icons/react';
import {
  Alert,
  AlertDescription,
  Button,
  buttonVariants,
  DataTableShell,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
  type DataColumn,
} from 'rgf-ds';
import {
  formatCents,
  formatCentsAsPesos,
  formatDayValue,
  formatShortDate,
  formatWeekRange,
} from '@/lib/format';
import { CloseWeekDialog } from './close-week-dialog';
import { useWeekPayroll, type PersonPay, type SiteCost, type WeekPayroll } from './use-weeks';
import { WeekStatusBadge } from './week-status-badge';

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const personSum = (person: PersonPay, pick: (line: PersonPay['lines'][number]) => number) =>
  sum(person.lines.map(pick));

/// A signed amount for a column that can go either way: concepts, adjustments.
const signedCents = (cents: number) => (cents === 0 ? '—' : formatCents(cents));

/** Sprint 4: one week's payroll by person and by site, and closing it. */
export function WeekPayrollPage() {
  const { id = '' } = useParams();
  const { data: payroll, isPending, isError } = useWeekPayroll(id);
  const [closing, setClosing] = useState(false);

  if (isPending) return <Spinner className="size-4" aria-label="Cargando…" />;
  if (isError || !payroll) {
    return (
      <Alert variant="destructive">
        <AlertDescription>No pudimos cargar esta semana.</AlertDescription>
      </Alert>
    );
  }

  const { week } = payroll;
  const missingWage = new Set(
    payroll.warnings
      .filter((warning) => warning.code === 'missing_wage')
      .map((warning) => warning.payLineId),
  );

  const columns: DataColumn<PersonPay>[] = [
    {
      key: 'puesto',
      label: 'Puesto',
      cell: (person) => person.lines.map((line) => line.position).join(', '),
      sort: (person) => person.lines[0]?.position ?? '',
    },
    {
      key: 'dias',
      label: 'Días',
      cellClass: 'tabular-nums',
      cell: (person) => formatDayValue(personSum(person, (line) => line.days)),
      sort: (person) => personSum(person, (line) => line.days),
    },
    {
      key: 'sueldo',
      label: 'Sueldo',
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
      cellClass: 'tabular-nums',
      cell: (person) => signedCents(personSum(person, (line) => line.overtimeCents)),
      sort: (person) => personSum(person, (line) => line.overtimeCents),
    },
    {
      key: 'conceptos',
      label: 'Conceptos',
      cellClass: 'tabular-nums',
      cell: (person) => signedCents(personSum(person, (line) => line.payItemsCents)),
      sort: (person) => personSum(person, (line) => line.payItemsCents),
    },
    {
      key: 'ajustes',
      label: 'Ajustes',
      cellClass: 'tabular-nums',
      cell: (person) => signedCents(personSum(person, (line) => line.adjustmentsCents)),
      sort: (person) => personSum(person, (line) => line.adjustmentsCents),
    },
    {
      key: 'total',
      label: 'Total',
      cellClass: 'tabular-nums',
      cell: (person) => formatCents(person.totalCents),
      sort: (person) => person.totalCents,
    },
    {
      key: 'sobre',
      label: 'Sobre',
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
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <header className="flex flex-col gap-3">
        <Link
          to="/semanas"
          className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft aria-hidden className="size-3.5" />
          Semanas
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight">
                {formatWeekRange(week.startsOn)}
              </h1>
              <WeekStatusBadge status={week.status} />
            </div>
            <p className="text-sm text-muted-foreground">
              {week.status === 'closed'
                ? `Cerrada el ${payroll.closedAt ? formatShortDate(payroll.closedAt) : '—'}. Así se pagó: las correcciones van como ajuste en la semana siguiente.`
                : 'Preliminar: los montos cambian con cada captura hasta que se cierre la semana.'}
            </p>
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

      <DataTableShell<PersonPay>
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
        primaryCell={(person) => (
          <span className="flex flex-col">
            <span>{person.workerName}</span>
            {person.alias ? (
              <span className="text-xs text-muted-foreground">{person.alias}</span>
            ) : null}
          </span>
        )}
        primarySort={(person) => person.workerName}
        columns={columns}
        rows={payroll.people}
        getRowId={(person) => person.workerId}
        entityPlural="personas"
        storageKey="nomina-semana"
      />

      <section className="flex flex-col gap-2">
        <h2 className="text-base font-semibold">Por obra</h2>
        <SiteTable sites={payroll.sites} />
      </section>

      {week.status === 'open' ? (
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
  if (sites.length === 0)
    return (
      <p className="text-sm text-muted-foreground">Todavía no hay nada capturado esta semana.</p>
    );
  return (
    <Table className="tabular-nums">
      <TableHeader>
        <TableRow>
          <TableHead>Obra</TableHead>
          <TableHead>Residente</TableHead>
          <TableHead className="text-right">Días</TableHead>
          <TableHead className="text-right">Nómina</TableHead>
          <TableHead className="text-right">Gastos</TableHead>
          <TableHead className="text-right">Costo</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {sites.map((site) => (
          <TableRow key={site.siteId ?? 'none'}>
            <TableCell>{site.siteName ?? 'Sin obra'}</TableCell>
            <TableCell className="text-muted-foreground">{site.supervisorName ?? '—'}</TableCell>
            <TableCell className="text-right">{formatDayValue(site.days)}</TableCell>
            <TableCell className="text-right">{formatCents(site.payrollCents)}</TableCell>
            <TableCell className="text-right">
              {site.expensesCents === 0 ? '—' : formatCents(site.expensesCents)}
            </TableCell>
            <TableCell className="text-right font-medium">{formatCents(site.costCents)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
      <TableFooter>
        <TableRow>
          <TableCell colSpan={2}>Total</TableCell>
          <TableCell className="text-right">
            {formatDayValue(sum(sites.map((site) => site.days)))}
          </TableCell>
          <TableCell className="text-right">
            {formatCents(sum(sites.map((site) => site.payrollCents)))}
          </TableCell>
          <TableCell className="text-right">
            {signedCents(sum(sites.map((site) => site.expensesCents)))}
          </TableCell>
          <TableCell className="text-right">
            {formatCents(sum(sites.map((site) => site.costCents)))}
          </TableCell>
        </TableRow>
      </TableFooter>
    </Table>
  );
}
