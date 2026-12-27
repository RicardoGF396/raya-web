import { useState } from 'react';
import { CircleHalf, CurrencyDollar, Handshake, HardHat, Plus, User } from '@phosphor-icons/react';
import { Button, DropdownMenuItem, toast } from 'rgf-ds';
import { StatusPill, type StatusTone } from '@/components/status-pill';
import { RecordTable, type RecordColumn } from '@/components/record-table/record-table';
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

  const columns: RecordColumn<Agreement>[] = [
    {
      key: 'residente',
      label: 'Residente',
      icon: <HardHat aria-hidden />,
      width: 200,
      cell: (agreement) => agreement.supervisor.name,
      sort: (agreement) => agreement.supervisor.name,
    },
    {
      key: 'beneficiario',
      label: 'Para quién',
      icon: <User aria-hidden />,
      cell: (agreement) => agreement.beneficiary ?? '—',
      sort: (agreement) => agreement.beneficiary ?? '',
    },
    {
      key: 'monto',
      label: 'Monto',
      icon: <CurrencyDollar aria-hidden />,
      align: 'right',
      width: 140,
      // BR-14: only the approved ones add up.
      total: (rows) =>
        formatCents(
          rows
            .filter((row) => row.status === 'approved')
            .reduce((sum, row) => sum + row.amountCents, 0),
        ),
      headClass: 'text-right',
      cellClass: 'text-right tabular-nums',
      cell: (agreement) => formatCents(agreement.amountCents),
      sort: (agreement) => agreement.amountCents,
    },
    {
      key: 'estado',
      label: 'Estado',
      icon: <CircleHalf aria-hidden />,
      // Two pills side by side at most (estado + "Tardío"): the widest pair is 170 px, plus the
      // cell's padding. Narrower, the second pill is cut off with no sign that it is there.
      width: 200,
      cell: (agreement) => <AgreementStatus agreement={agreement} />,
      sort: (agreement) => agreement.status,
    },
  ];

  return (
    <CatalogPageShell>
      {!weeksPending && weekId === null ? (
        <p className="text-sm text-muted-foreground">
          Todavía no hay semanas. Registra un acuerdo para abrir la primera.
        </p>
      ) : (
        <RecordTable<Agreement>
          leading={
            <>
              <WeekPicker weeks={weeks} selected={selected} onSelect={select} />
              {selected ? <WeekStatusBadge status={selected.week.status} /> : null}
            </>
          }
          actions={
            <Button size="sm" onClick={() => setCapturing(true)}>
              <Plus aria-hidden />
              Registrar acuerdo
            </Button>
          }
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
          primaryIcon={<Handshake aria-hidden />}
          primaryCell={(agreement) => agreement.description}
          primarySort={(agreement) => agreement.description}
          columns={columns}
          rows={rows}
          loading={weeksPending || isPending}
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
          emptyDescription="Registra un acuerdo y, una vez autorizado, se suma a la nómina de la semana."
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

const STATUS: Record<Agreement['status'], { label: string; tone: StatusTone }> = {
  pending: { label: 'Pendiente', tone: 'warning' },
  approved: { label: 'Autorizado', tone: 'success' },
  rejected: { label: 'Rechazado', tone: 'danger' },
};

function AgreementStatus({ agreement }: { agreement: Agreement }) {
  if (agreement.cancelledAt) {
    return (
      <StatusPill tone="neutral" title={agreement.cancelReason ?? undefined}>
        Cancelado
      </StatusPill>
    );
  }
  const { label, tone } = STATUS[agreement.status];
  return (
    <div className="flex items-center gap-1">
      <StatusPill
        tone={tone}
        title={
          agreement.decidedAt ? `Decidido el ${formatShortDate(agreement.decidedAt)}` : undefined
        }
      >
        {label}
      </StatusPill>
      {agreement.isLate ? (
        <StatusPill tone="info" title="Se registró después del corte del viernes.">
          Tardío
        </StatusPill>
      ) : null}
    </div>
  );
}
