import {
  CalendarCheck,
  CalendarDots,
  CircleHalf,
  CurrencyDollar,
  Envelope,
  Users,
} from '@phosphor-icons/react';
import { RecordTable, type RecordColumn } from '@/components/record-table/record-table';
import { CatalogPageShell } from '@/features/catalog/catalog-shell';
import { formatCents, formatCentsAsPesos, formatShortDate, formatWeekRange } from '@/lib/format';
import { useWeekSummaries, type WeekSummary } from './use-weeks';
import { WeekStatusBadge } from './week-status-badge';

/** Sprint 4: every week with its status and what its payroll comes to. */
export function WeeksPage() {
  const { data: weeks, isPending } = useWeekSummaries();

  const columns: RecordColumn<WeekSummary>[] = [
    {
      key: 'estado',
      label: 'Estado',
      icon: <CircleHalf aria-hidden />,
      width: 140,
      cell: (summary) => <WeekStatusBadge status={summary.week.status} />,
      sort: (summary) => summary.week.status,
    },
    {
      key: 'personas',
      label: 'Personas',
      icon: <Users aria-hidden />,
      align: 'right',
      width: 120,
      cellClass: 'tabular-nums',
      cell: (summary) => summary.people,
      sort: (summary) => summary.people,
    },
    {
      key: 'nomina',
      label: 'Nómina',
      icon: <CurrencyDollar aria-hidden />,
      align: 'right',
      cellClass: 'tabular-nums',
      cell: (summary) => formatCents(summary.payrollCents),
      sort: (summary) => summary.payrollCents,
    },
    {
      key: 'sobres',
      label: 'Sobres',
      icon: <Envelope aria-hidden />,
      align: 'right',
      cellClass: 'tabular-nums',
      cell: (summary) => formatCentsAsPesos(summary.envelopesCents),
      sort: (summary) => summary.envelopesCents,
    },
    {
      key: 'cierre',
      label: 'Cerrada el',
      icon: <CalendarCheck aria-hidden />,
      cell: (summary) => (summary.closedAt ? formatShortDate(summary.closedAt) : '—'),
      sort: (summary) => summary.closedAt ?? '',
    },
  ];

  return (
    <CatalogPageShell>
      <RecordTable<WeekSummary>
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
        primaryIcon={<CalendarDots aria-hidden />}
        primaryCell={(summary) =>
          formatWeekRange(summary.week.startsOn).replace(/^Semana del /, '')
        }
        primarySort={(summary) => summary.week.startsOn}
        // TODO(rgf-ds): DS-12, use the exported PRIMARY_SORT_KEY once there is one.
        defaultSort={{ key: '__primary__', dir: 'desc' }}
        columns={columns}
        rows={weeks ?? []}
        loading={isPending}
        getRowId={(summary) => summary.week.id}
        primaryHref={(summary) => `/semanas/${summary.week.id}`}
        entityPlural="semanas"
        emptyDescription="La primera semana se abre desde Asistencia."
      />
    </CatalogPageShell>
  );
}
