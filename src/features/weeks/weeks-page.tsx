import { useNavigate } from 'react-router';
import { DataTableShell, Spinner, type DataColumn } from 'rgf-ds';
import { CatalogPageShell } from '@/features/catalog/catalog-shell';
import { formatCents, formatCentsAsPesos, formatShortDate, formatWeekRange } from '@/lib/format';
import { useWeekSummaries, type WeekSummary } from './use-weeks';
import { WeekStatusBadge } from './week-status-badge';

/** Sprint 4: every week with its status and what its payroll comes to. */
export function WeeksPage() {
  const navigate = useNavigate();
  const { data: weeks, isPending } = useWeekSummaries();

  const columns: DataColumn<WeekSummary>[] = [
    {
      key: 'estado',
      label: 'Estado',
      cell: (summary) => <WeekStatusBadge status={summary.week.status} />,
      sort: (summary) => summary.week.status,
    },
    {
      key: 'personas',
      label: 'Personas',
      cellClass: 'tabular-nums',
      cell: (summary) => summary.people,
      sort: (summary) => summary.people,
    },
    {
      key: 'nomina',
      label: 'Nómina',
      cellClass: 'tabular-nums',
      cell: (summary) => formatCents(summary.payrollCents),
      sort: (summary) => summary.payrollCents,
    },
    {
      key: 'sobres',
      label: 'Sobres',
      cellClass: 'tabular-nums',
      cell: (summary) => formatCentsAsPesos(summary.envelopesCents),
      sort: (summary) => summary.envelopesCents,
    },
    {
      key: 'cierre',
      label: 'Cerrada el',
      cell: (summary) => (summary.closedAt ? formatShortDate(summary.closedAt) : '—'),
      sort: (summary) => summary.closedAt ?? '',
    },
  ];

  return (
    <CatalogPageShell
      title="Semanas"
      description="La nómina de cada semana. Mientras esté abierta es preliminar; al cerrarla queda como se pagó."
    >
      {isPending ? (
        <Spinner className="size-4" aria-label="Cargando…" />
      ) : (
        <DataTableShell<WeekSummary>
          metrics={[]}
          hidePeriodFilter
          filterItems={{ todas: 'Todas', abiertas: 'Abiertas', cerradas: 'Cerradas' }}
          matchesFilter={(summary, filter) =>
            filter === 'todas'
              ? true
              : filter === 'abiertas'
                ? summary.week.status === 'open'
                : summary.week.status === 'closed'
          }
          matchesSearch={(summary, query) =>
            formatWeekRange(summary.week.startsOn).toLowerCase().includes(query.toLowerCase())
          }
          searchPlaceholder="Buscar por fecha…"
          primaryHeader="Semana"
          primaryCell={(summary) =>
            formatWeekRange(summary.week.startsOn).replace(/^Semana del /, '')
          }
          primarySort={(summary) => summary.week.startsOn}
          // TODO(rgf-ds): DS-12, use the exported PRIMARY_SORT_KEY once there is one.
          defaultSort={{ key: '__primary__', dir: 'desc' }}
          columns={columns}
          rows={weeks ?? []}
          getRowId={(summary) => summary.week.id}
          onRowClick={(summary) => navigate(`/semanas/${summary.week.id}`)}
          entityPlural="semanas"
        />
      )}
    </CatalogPageShell>
  );
}
