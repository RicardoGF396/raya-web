import { useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  Buildings,
  CalendarBlank,
  CurrencyDollar,
  DownloadSimple,
  Envelope,
  Hash,
  Printer,
  Signature,
  Tag,
  UserCircle,
  Users,
} from '@phosphor-icons/react';
import {
  Alert,
  AlertDescription,
  Button,
  Tabs,
  TabsList,
  TabsTrigger,
  buttonVariants,
  toast,
} from 'rgf-ds';
import { EntityAvatar } from '@/components/entity-avatar';
import {
  RecordTable,
  type RecordColumn,
  type RecordMetric,
} from '@/components/record-table/record-table';
import { useWorkerSheet } from '@/features/people/use-worker-sheet';
import { CatalogPageShell } from '@/features/catalog/catalog-shell';
import { useSelectedWeek } from '@/features/weeks/use-selected-week';
import { WeekPicker } from '@/features/weeks/week-picker';
import { WeekStatusBadge } from '@/features/weeks/week-status-badge';
import { formatCents, formatCentsAsPesos, formatDayValue, formatWeekday } from '@/lib/format';
import { requestErrorMessage } from '@/lib/request-error';
import {
  REPORTS,
  downloadWeekExcel,
  useWeekReport,
  type ReportOf,
  type ReportType,
} from './use-reports';

const TAB_LABEL: Record<ReportType, string> = {
  summary: 'Por residente',
  'site-payroll': 'Nómina por obra',
  envelopes: 'Sobres',
  attendance: 'Asistencia',
};

const signed = (cents: number) => (cents === 0 ? '—' : formatCents(cents));
const dayHeader = (date: string) =>
  `${formatWeekday(date).replace('.', '')} ${Number(date.slice(8))}`;
const sum = <T,>(rows: readonly T[], pick: (row: T) => number) =>
  rows.reduce((total, row) => total + pick(row), 0);

/**
 * Sprint 6, on screen: the week's four reports as tabs over one table each, laid out like every
 * other list. Printing and the PDF stay where they were: "Imprimir" opens the open tab's report on
 * letter paper, in its own browser tab.
 */
export function ReportsPage() {
  const [params, setParams] = useSearchParams();
  const requested = params.get('vista');
  const tab: ReportType = REPORTS.some((report) => report.type === requested)
    ? (requested as ReportType)
    : 'summary';
  const setTab = (next: ReportType) =>
    setParams(
      (current) => {
        const updated = new URLSearchParams(current);
        updated.set('vista', next);
        return updated;
      },
      { replace: true },
    );

  const week = useSelectedWeek();
  const weekId = week.selected?.week.id;

  if (!week.isPending && !week.selected) {
    return (
      <CatalogPageShell>
        <p className="p-6 text-sm text-muted-foreground">Todavía no hay semanas.</p>
      </CatalogPageShell>
    );
  }

  const leading = (
    <>
      <WeekPicker weeks={week.weeks} selected={week.selected} onSelect={week.select} />
      {week.selected ? <WeekStatusBadge status={week.selected.week.status} /> : null}
    </>
  );
  const actions = weekId ? (
    <ReportActions weekId={weekId} weekStart={week.selected!.week.startsOn} type={tab} />
  ) : null;
  const shared = { weekId, loadingWeek: week.isPending, leading, actions };

  return (
    <CatalogPageShell>
      <Tabs value={tab} onValueChange={(value) => setTab(value as ReportType)}>
        <div className="flex h-11 shrink-0 items-end border-b border-border bg-card px-4">
          <TabsList variant="line" className="h-full">
            {REPORTS.map((report) => (
              <TabsTrigger key={report.type} value={report.type} title={report.description}>
                {TAB_LABEL[report.type]}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
      </Tabs>
      {/* Only the open tab's table is mounted, so only its report is fetched. */}
      {tab === 'summary' ? <SummaryTab {...shared} /> : null}
      {tab === 'site-payroll' ? <SitePayrollTab {...shared} /> : null}
      {tab === 'envelopes' ? <EnvelopesTab {...shared} /> : null}
      {tab === 'attendance' ? <AttendanceTab {...shared} /> : null}
    </CatalogPageShell>
  );
}

interface TabProps {
  weekId: string | undefined;
  loadingWeek: boolean;
  leading: ReactNode;
  actions: ReactNode;
}

function ReportActions({
  weekId,
  weekStart,
  type,
}: {
  weekId: string;
  weekStart: string;
  type: ReportType;
}) {
  const [downloading, setDownloading] = useState(false);
  const download = async () => {
    setDownloading(true);
    try {
      await downloadWeekExcel(weekId, weekStart);
    } catch (error) {
      toast.error(requestErrorMessage(error));
    } finally {
      setDownloading(false);
    }
  };
  return (
    <>
      <Link
        to={`/imprimir/${weekId}/${type}`}
        target="_blank"
        rel="noopener"
        title="Abre el reporte en hoja carta, para imprimir o guardar como PDF"
        className={buttonVariants({ variant: 'outline', size: 'sm' })}
      >
        <Printer aria-hidden />
        Imprimir
      </Link>
      <Button variant="outline" size="sm" onClick={download} disabled={downloading}>
        <DownloadSimple aria-hidden />
        {downloading ? 'Preparando…' : 'Excel'}
      </Button>
    </>
  );
}

/// What every tab's table shares: the week picker before the bar, the print and Excel after it.
function useReportTable<T extends ReportType>(weekId: string | undefined, type: T) {
  const report = useWeekReport(weekId, type, { live: true });
  const data = report.data?.type === type ? (report.data as ReportOf<T>) : undefined;
  return { data, loading: report.isPending, error: report.isError };
}

function ReportError() {
  return (
    <div className="p-4">
      <Alert variant="destructive">
        <AlertDescription>No pudimos generar este reporte.</AlertDescription>
      </Alert>
    </div>
  );
}

const person = (name: string, seed: string, extra?: ReactNode) => (
  <span className="flex min-w-0 items-center gap-2">
    <EntityAvatar seed={seed} kind="person" size="sm" className="shrink-0" />
    <span className="truncate">{name}</span>
    {extra}
  </span>
);

// ------------------------------------------------------------------ por residente

type SupervisorRow = ReportOf<'summary'>['supervisors'][number];

function SummaryTab({ weekId, loadingWeek, leading, actions }: TabProps) {
  const { data, loading, error } = useReportTable(weekId, 'summary');
  if (error) return <ReportError />;
  const rows = data?.supervisors ?? [];

  const metrics: RecordMetric[] = [
    { label: 'Total general', value: formatCents(data?.totalCents ?? 0) },
    { label: 'Obras', value: formatCents(sum(rows, (row) => row.sitesCents)) },
    {
      label: 'Acuerdos autorizados',
      value: formatCents(sum(rows, (row) => row.approvedAgreementsCents)),
    },
  ];
  const columns: RecordColumn<SupervisorRow>[] = [
    {
      key: 'obras',
      label: 'Obras',
      icon: <Buildings aria-hidden />,
      width: 280,
      cell: (row) => row.sites.map((site) => site.siteName ?? 'Ajustes sin obra').join(', '),
      sort: (row) => row.sites.length,
    },
    {
      key: 'costo',
      label: 'Total obras',
      icon: <CurrencyDollar aria-hidden />,
      align: 'right',
      width: 150,
      cellClass: 'tabular-nums',
      cell: (row) => formatCents(row.sitesCents),
      sort: (row) => row.sitesCents,
      total: (shown) => formatCents(sum(shown, (row) => row.sitesCents)),
    },
    {
      key: 'acuerdos',
      label: 'Acuerdos',
      icon: <Tag aria-hidden />,
      align: 'right',
      width: 150,
      cellClass: 'tabular-nums',
      cell: (row) => signed(row.approvedAgreementsCents),
      sort: (row) => row.approvedAgreementsCents,
      total: (shown) => signed(sum(shown, (row) => row.approvedAgreementsCents)),
    },
    {
      key: 'total',
      label: 'Total',
      icon: <CurrencyDollar aria-hidden />,
      align: 'right',
      cellClass: 'tabular-nums font-medium',
      cell: (row) => formatCents(row.totalCents),
      sort: (row) => row.totalCents,
      total: (shown) => formatCents(sum(shown, (row) => row.totalCents)),
    },
  ];

  return (
    <RecordTable<SupervisorRow>
      storageKey="resumen-residentes"
      leading={leading}
      actions={actions}
      metrics={metrics}
      filterItems={{ todos: 'Todos', conAcuerdos: 'Con acuerdos' }}
      matchesFilter={(row, filter) => filter !== 'conAcuerdos' || row.agreements.length > 0}
      matchesSearch={(row, query) =>
        [row.supervisorName ?? 'Sin residente', ...row.sites.map((site) => site.siteName ?? '')]
          .join(' ')
          .toLowerCase()
          .includes(query.toLowerCase())
      }
      searchPlaceholder="Buscar residente u obra…"
      primaryHeader="Residente"
      primaryIcon={<UserCircle aria-hidden />}
      primaryCell={(row) =>
        person(row.supervisorName ?? 'Sin residente', row.supervisorId ?? 'none')
      }
      primarySort={(row) => row.supervisorName ?? ''}
      columns={columns}
      rows={rows}
      getRowId={(row) => row.supervisorId ?? 'none'}
      entityPlural="residentes"
      emptyDescription="Esta semana no tiene nómina todavía."
      loading={loadingWeek || loading}
    />
  );
}

// ------------------------------------------------------------------ nómina por obra

type PayrollRow = ReportOf<'site-payroll'>['sites'][number]['rows'][number] & {
  siteKey: string;
  siteName: string;
};

function SitePayrollTab({ weekId, loadingWeek, leading, actions }: TabProps) {
  const { data, loading, error } = useReportTable(weekId, 'site-payroll');
  if (error) return <ReportError />;
  const dates = data?.dates ?? [];
  const sites = data?.sites ?? [];
  const rows: PayrollRow[] = sites.flatMap((site) =>
    site.rows.map((row) => ({
      ...row,
      siteKey: site.siteId ?? 'none',
      siteName: site.siteName ?? 'Ajustes sin obra',
    })),
  );

  const metrics: RecordMetric[] = [
    { label: 'Nómina', value: formatCents(sum(sites, (site) => site.payrollCents)) },
    { label: 'Gastos de obra', value: formatCents(sum(sites, (site) => site.expensesCents)) },
    { label: 'Costo de las obras', value: formatCents(sum(sites, (site) => site.costCents)) },
    { label: 'Obras', value: String(sites.length) },
  ];
  const money = (
    key: string,
    label: string,
    pick: (row: PayrollRow) => number,
    format = signed,
  ): RecordColumn<PayrollRow> => ({
    key,
    label,
    align: 'right',
    width: 130,
    cellClass: 'tabular-nums',
    cell: (row) => format(pick(row)),
    sort: pick,
    total: (shown) => format(sum(shown, pick)),
  });
  const columns: RecordColumn<PayrollRow>[] = [
    {
      key: 'obra',
      label: 'Obra',
      icon: <Buildings aria-hidden />,
      width: 200,
      cell: (row) => row.siteName,
      sort: (row) => row.siteName,
    },
    {
      key: 'puesto',
      label: 'Puesto',
      width: 140,
      cell: (row) => row.position,
      sort: (row) => row.position,
    },
    ...dates.map((date, index): RecordColumn<PayrollRow> => ({
      key: `dia-${date}`,
      label: dayHeader(date),
      align: 'right',
      width: 72,
      headClass: 'capitalize',
      cellClass: 'tabular-nums',
      cell: (row) => (row.days[index] === null ? '' : formatDayValue(row.days[index]!)),
    })),
    {
      key: 'dias',
      label: 'Días',
      icon: <Hash aria-hidden />,
      align: 'right',
      width: 90,
      cellClass: 'tabular-nums',
      cell: (row) => formatDayValue(row.totalDays),
      sort: (row) => row.totalDays,
      total: (shown) => formatDayValue(sum(shown, (row) => row.totalDays)),
    },
    {
      ...money('sueldo', 'Sueldo', (row) => row.wageCents, formatCents),
      cell: (row) =>
        row.weeklyWageCents === null ? (
          <span className="text-warning">Sin sueldo</span>
        ) : (
          formatCents(row.wageCents)
        ),
    },
    money('extra', 'Extra', (row) => row.overtimeCents),
    money('conceptos', 'Conceptos', (row) => row.payItemsCents),
    money('ajustes', 'Ajustes', (row) => row.adjustmentsCents),
    {
      ...money('total', 'Total', (row) => row.totalCents, formatCents),
      cellClass: 'tabular-nums font-medium',
    },
  ];

  return (
    <RecordTable<PayrollRow>
      storageKey="resumen-nomina"
      leading={leading}
      actions={actions}
      metrics={metrics}
      filterItems={{ todas: 'Todas', sinSueldo: 'Sin sueldo', conAjustes: 'Con ajustes' }}
      matchesFilter={(row, filter) =>
        filter === 'sinSueldo'
          ? row.weeklyWageCents === null
          : filter === 'conAjustes'
            ? row.adjustmentsCents !== 0
            : true
      }
      matchesSearch={(row, query) =>
        `${row.workerName} ${row.position} ${row.siteName}`
          .toLowerCase()
          .includes(query.toLowerCase())
      }
      searchPlaceholder="Buscar persona, puesto u obra…"
      primaryHeader="Persona"
      primaryIcon={<UserCircle aria-hidden />}
      primaryCell={(row) => person(row.workerName, `${row.workerName}|${row.position}`)}
      primarySort={(row) => row.workerName}
      defaultSort={{ key: 'obra', dir: 'asc' }}
      columns={columns}
      rows={rows}
      getRowId={(row) => `${row.siteKey}|${row.workerName}|${row.position}`}
      entityPlural="personas"
      emptyDescription="Esta semana no tiene nómina todavía."
      loading={loadingWeek || loading}
    />
  );
}

// ------------------------------------------------------------------ sobres

type EnvelopeRow = ReportOf<'envelopes'>['envelopes'][number];

function EnvelopesTab({ weekId, loadingWeek, leading, actions }: TabProps) {
  const { data, loading, error } = useReportTable(weekId, 'envelopes');
  const sheet = useWorkerSheet();
  if (error) return <ReportError />;
  const mismatch = data ? data.cashToWithdrawCents !== data.payrollCashToWithdrawCents : false;

  const metrics: RecordMetric[] = [
    { label: 'Efectivo a retirar', value: formatCents(data?.cashToWithdrawCents ?? 0) },
    { label: 'Sobres de nómina', value: formatCentsAsPesos(data?.envelopesCents ?? 0) },
    { label: 'Reembolsos', value: formatCents(data?.reimbursementsCents ?? 0) },
    { label: 'Sobres', value: String(data?.envelopes.length ?? 0) },
  ];
  const columns: RecordColumn<EnvelopeRow>[] = [
    {
      key: 'obra',
      label: 'Obra al cierre',
      icon: <Buildings aria-hidden />,
      width: 260,
      cell: (row) => row.siteName ?? '—',
      sort: (row) => row.siteName ?? '',
    },
    {
      key: 'sobre',
      label: 'Sobre',
      icon: <Envelope aria-hidden />,
      align: 'right',
      cellClass: 'tabular-nums font-medium',
      cell: (row) => formatCentsAsPesos(row.envelopeCents),
      sort: (row) => row.envelopeCents,
      total: (shown) => formatCentsAsPesos(sum(shown, (row) => row.envelopeCents)),
    },
  ];

  return (
    <>
      {mismatch && data ? (
        <div className="shrink-0 border-b border-border bg-card px-4 py-2">
          <Alert variant="destructive">
            <AlertDescription>
              {`Los sobres suman ${formatCents(data.cashToWithdrawCents)} y la nómina dice ${formatCents(data.payrollCashToWithdrawCents)}. Revisa antes de retirar.`}
            </AlertDescription>
          </Alert>
        </div>
      ) : null}
      <RecordTable<EnvelopeRow>
        storageKey="resumen-sobres"
        leading={leading}
        actions={actions}
        metrics={metrics}
        filterItems={{ todos: 'Todos' }}
        matchesFilter={() => true}
        matchesSearch={(row, query) =>
          `${row.workerName} ${row.alias ?? ''} ${row.siteName ?? ''}`
            .toLowerCase()
            .includes(query.toLowerCase())
        }
        searchPlaceholder="Buscar persona u obra…"
        primaryHeader="Persona"
        primaryIcon={<UserCircle aria-hidden />}
        primaryCell={(row) =>
          person(
            row.workerName,
            row.workerId,
            row.alias ? <span className="text-muted-foreground">({row.alias})</span> : null,
          )
        }
        primarySort={(row) => row.workerName}
        onPrimaryOpen={(row) => sheet.open(row.workerId)}
        columns={columns}
        rows={data?.envelopes ?? []}
        getRowId={(row) => row.workerId}
        entityPlural="sobres"
        emptyDescription="Esta semana no tiene sobres todavía."
        loading={loadingWeek || loading}
      />
    </>
  );
}

// ------------------------------------------------------------------ asistencia

type AttendanceRow = ReportOf<'attendance'>['sites'][number]['rows'][number] & {
  siteKey: string;
  siteName: string;
};

function AttendanceTab({ weekId, loadingWeek, leading, actions }: TabProps) {
  const { data, loading, error } = useReportTable(weekId, 'attendance');
  if (error) return <ReportError />;
  const dates = data?.dates ?? [];
  const sites = data?.sites ?? [];
  const rows: AttendanceRow[] = sites.flatMap((site) =>
    site.rows.map((row) => ({ ...row, siteKey: site.siteId, siteName: site.siteName })),
  );
  const signedDays = sum(rows, (row) => row.days.filter((cell) => cell.signed).length);

  const metrics: RecordMetric[] = [
    { label: 'Personas', value: String(rows.length) },
    { label: 'Días trabajados', value: formatDayValue(sum(rows, (row) => row.totalDays)) },
    { label: 'Días firmados', value: String(signedDays) },
    { label: 'Movimientos', value: String(sum(sites, (site) => site.transfers.length)) },
  ];
  const columns: RecordColumn<AttendanceRow>[] = [
    {
      key: 'obra',
      label: 'Obra',
      icon: <Buildings aria-hidden />,
      width: 200,
      cell: (row) => row.siteName,
      sort: (row) => row.siteName,
    },
    {
      key: 'puesto',
      label: 'Puesto',
      width: 140,
      cell: (row) => row.position,
      sort: (row) => row.position,
    },
    ...dates.map((date, index): RecordColumn<AttendanceRow> => ({
      key: `dia-${date}`,
      label: dayHeader(date),
      icon: <CalendarBlank aria-hidden />,
      align: 'right',
      width: 96,
      headClass: 'capitalize',
      cellClass: 'tabular-nums',
      cell: (row) => {
        const cell = row.days[index]!;
        const hours =
          cell.punchIn || cell.punchOut
            ? `Entrada ${cell.punchIn ?? '—'} · salida ${cell.punchOut ?? '—'}`
            : undefined;
        return (
          <span className="inline-flex items-center gap-1" title={hours}>
            {cell.signed ? (
              <Signature aria-label="Firmado" className="size-3.5 text-muted-foreground" />
            ) : null}
            {cell.value === null ? '' : formatDayValue(cell.value)}
          </span>
        );
      },
    })),
    {
      key: 'dias',
      label: 'Días',
      icon: <Hash aria-hidden />,
      align: 'right',
      cellClass: 'tabular-nums font-medium',
      cell: (row) => formatDayValue(row.totalDays),
      sort: (row) => row.totalDays,
      total: (shown) => formatDayValue(sum(shown, (row) => row.totalDays)),
    },
  ];

  return (
    <RecordTable<AttendanceRow>
      storageKey="resumen-asistencia"
      leading={leading}
      actions={actions}
      metrics={metrics}
      filterItems={{ todas: 'Todas', firmadas: 'Con firmas' }}
      matchesFilter={(row, filter) => filter !== 'firmadas' || row.days.some((cell) => cell.signed)}
      matchesSearch={(row, query) =>
        `${row.workerName} ${row.position} ${row.siteName}`
          .toLowerCase()
          .includes(query.toLowerCase())
      }
      searchPlaceholder="Buscar persona, puesto u obra…"
      primaryHeader="Persona"
      primaryIcon={<Users aria-hidden />}
      primaryCell={(row) => person(row.workerName, `${row.workerName}|${row.position}`)}
      primarySort={(row) => row.workerName}
      defaultSort={{ key: 'obra', dir: 'asc' }}
      columns={columns}
      rows={rows}
      getRowId={(row) => `${row.siteKey}|${row.workerName}|${row.position}`}
      entityPlural="personas"
      emptyDescription="Nadie tiene asistencia esta semana todavía."
      loading={loadingWeek || loading}
    />
  );
}
