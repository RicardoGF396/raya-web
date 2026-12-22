import { useState } from 'react';
import { Plus } from '@phosphor-icons/react';
import {
  Badge,
  Button,
  DataTableShell,
  DropdownMenuItem,
  Spinner,
  toast,
  type DataColumn,
} from 'rgf-ds';
import { ReasonDialog } from '@/components/reason-dialog';
import { CatalogPageShell } from '@/features/catalog/catalog-shell';
import { useSelectedWeek } from '@/features/weeks/use-selected-week';
import { WeekPicker } from '@/features/weeks/week-picker';
import { WeekStatusBadge } from '@/features/weeks/week-status-badge';
import { formatCents, formatShortDate } from '@/lib/format';
import { requestErrorMessage } from '@/lib/request-error';
import { AgreementDialog } from './agreement-dialog';
import {
  useAgreements,
  useCancelAgreement,
  useDecideAgreement,
  type Agreement,
  type Decision,
} from './use-agreements';

const live = (agreement: Agreement) => agreement.cancelledAt === null;

/**
 * Sprint 5: agreements per supervisor (BR-14). They belong to no site; only approved ones are paid,
 * and a rejected one stays on the list. The decision can change while the week is open.
 */
export function AgreementsPage() {
  const { weeks, selected, select, isPending: weeksPending } = useSelectedWeek();
  const weekId = selected?.week.id ?? null;
  const { data: agreements, isPending } = useAgreements(weekId);
  const decide = useDecideAgreement();
  const cancel = useCancelAgreement();

  const [capturing, setCapturing] = useState(false);
  const [cancelling, setCancelling] = useState<Agreement | null>(null);

  const open = selected?.week.status === 'open';
  const rows = agreements ?? [];
  const total = (status: Agreement['status']) =>
    rows
      .filter((agreement) => live(agreement) && agreement.status === status)
      .reduce((sum, a) => sum + a.amountCents, 0);
  const supervisors = new Map(
    rows.map((agreement) => [agreement.supervisor.id, agreement.supervisor.name]),
  );

  const decideTo = (agreement: Agreement, decision: Decision) =>
    decide.mutate(
      { id: agreement.id, decision },
      {
        onSuccess: () =>
          toast.success(decision === 'approved' ? 'Acuerdo autorizado' : 'Acuerdo rechazado'),
        onError: (error) => toast.error(requestErrorMessage(error)),
      },
    );

  const columns: DataColumn<Agreement>[] = [
    {
      key: 'residente',
      label: 'Residente',
      cell: (agreement) => agreement.supervisor.name,
      sort: (agreement) => agreement.supervisor.name,
    },
    {
      key: 'beneficiario',
      label: 'Para quién',
      cell: (agreement) => agreement.beneficiary ?? '—',
      sort: (agreement) => agreement.beneficiary ?? '',
    },
    {
      key: 'monto',
      label: 'Monto',
      headClass: 'text-right',
      cellClass: 'text-right tabular-nums',
      cell: (agreement) => formatCents(agreement.amountCents),
      sort: (agreement) => agreement.amountCents,
    },
    {
      key: 'estado',
      label: 'Estado',
      cell: (agreement) => <AgreementStatus agreement={agreement} />,
      sort: (agreement) => agreement.status,
    },
  ];

  return (
    <CatalogPageShell
      title="Acuerdos"
      description="Gastos fuera de la obra pactados con el ingeniero. No suman a ninguna obra; solo los autorizados se pagan."
      actions={
        <Button onClick={() => setCapturing(true)}>
          <Plus aria-hidden />
          Registrar acuerdo
        </Button>
      }
    >
      <div className="flex flex-wrap items-center gap-3">
        <WeekPicker weeks={weeks} selected={selected} onSelect={select} />
        {selected ? <WeekStatusBadge status={selected.week.status} /> : null}
      </div>

      {weeksPending || (weekId !== null && isPending) ? (
        <Spinner className="size-4" aria-label="Cargando…" />
      ) : weekId === null ? (
        <p className="text-sm text-muted-foreground">
          Todavía no hay semanas. Registra un acuerdo para abrir la primera.
        </p>
      ) : (
        <DataTableShell<Agreement>
          metrics={[
            { label: 'Autorizados', value: formatCents(total('approved')), spark: [] },
            { label: 'Pendientes', value: formatCents(total('pending')), spark: [] },
            { label: 'Rechazados', value: formatCents(total('rejected')), spark: [] },
          ]}
          hidePeriodFilter
          filterItems={{
            todos: 'Todos',
            pending: 'Pendientes',
            approved: 'Autorizados',
            rejected: 'Rechazados',
            cancelado: 'Cancelados',
            ...Object.fromEntries([...supervisors].map(([id, name]) => [`residente:${id}`, name])),
          }}
          filterGroups={[
            { label: 'Estado', keys: ['pending', 'approved', 'rejected', 'cancelado'] },
            { label: 'Residente', keys: [...supervisors.keys()].map((id) => `residente:${id}`) },
          ]}
          matchesFilter={(agreement, filter) => {
            if (filter === 'todos') return true;
            if (filter === 'cancelado') return !live(agreement);
            if (filter.startsWith('residente:'))
              return agreement.supervisor.id === filter.slice(10);
            return live(agreement) && agreement.status === filter;
          }}
          matchesSearch={(agreement, query) =>
            `${agreement.description} ${agreement.beneficiary ?? ''} ${agreement.supervisor.name}`
              .toLowerCase()
              .includes(query.toLowerCase())
          }
          searchPlaceholder="Buscar acuerdo…"
          primaryHeader="Acuerdo"
          primaryCell={(agreement) => agreement.description}
          primarySort={(agreement) => agreement.description}
          columns={columns}
          rows={rows}
          getRowId={(agreement) => agreement.id}
          isRowCancelled={(agreement) => !live(agreement)}
          rowActions={
            open
              ? (agreement) =>
                  live(agreement) ? (
                    <>
                      {agreement.status !== 'approved' ? (
                        <DropdownMenuItem onClick={() => decideTo(agreement, 'approved')}>
                          Autorizar
                        </DropdownMenuItem>
                      ) : null}
                      {agreement.status !== 'rejected' ? (
                        <DropdownMenuItem onClick={() => decideTo(agreement, 'rejected')}>
                          Rechazar
                        </DropdownMenuItem>
                      ) : null}
                      <DropdownMenuItem
                        variant="destructive"
                        onClick={() => setCancelling(agreement)}
                      >
                        Cancelar acuerdo
                      </DropdownMenuItem>
                    </>
                  ) : null
              : undefined
          }
          entityPlural="acuerdos"
        />
      )}

      <AgreementDialog
        open={capturing}
        onOpenChange={setCapturing}
        onSaved={(agreement) => select(agreement.weekId)}
      />
      <ReasonDialog
        open={cancelling !== null}
        onOpenChange={(next) => {
          if (!next) {
            setCancelling(null);
            cancel.reset();
          }
        }}
        title="Cancelar acuerdo"
        description="Se capturó por error y no se va a decidir. Queda en la lista, tachado. Si no se va a pagar, mejor recházalo."
        confirmLabel="Cancelar acuerdo"
        pending={cancel.isPending}
        error={requestErrorMessage(cancel.error)}
        onConfirm={(reason) =>
          cancelling &&
          cancel.mutate(
            { id: cancelling.id, reason },
            {
              onSuccess: () => {
                toast.success('Acuerdo cancelado');
                setCancelling(null);
              },
            },
          )
        }
      />
    </CatalogPageShell>
  );
}

const STATUS: Record<
  Agreement['status'],
  { label: string; variant: 'outline' | 'secondary' | 'destructive' }
> = {
  pending: { label: 'Pendiente', variant: 'outline' },
  approved: { label: 'Autorizado', variant: 'secondary' },
  rejected: { label: 'Rechazado', variant: 'destructive' },
};

function AgreementStatus({ agreement }: { agreement: Agreement }) {
  if (agreement.cancelledAt) {
    return (
      <Badge variant="outline" title={agreement.cancelReason ?? undefined}>
        Cancelado
      </Badge>
    );
  }
  const { label, variant } = STATUS[agreement.status];
  return (
    <div className="flex flex-wrap items-center gap-1">
      <Badge
        variant={variant}
        title={
          agreement.decidedAt ? `Decidido el ${formatShortDate(agreement.decidedAt)}` : undefined
        }
      >
        {label}
      </Badge>
      {agreement.isLate ? (
        <Badge variant="outline" title="Se registró después del corte del viernes.">
          Tardío
        </Badge>
      ) : null}
    </div>
  );
}
