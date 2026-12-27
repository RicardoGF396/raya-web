import { useState } from 'react';
import {
  Buildings,
  CircleHalf,
  CurrencyDollar,
  Plus,
  Receipt,
  Tag,
  User,
  Wallet,
} from '@phosphor-icons/react';
import { Button, DropdownMenuItem, toast } from 'rgf-ds';
import { StatusPill } from '@/components/status-pill';
import { RecordTable, type RecordColumn } from '@/components/record-table/record-table';
import { ReasonDialog } from '@/components/reason-dialog';
import { CatalogPageShell } from '@/features/catalog/catalog-shell';
import { useSelectedWeek } from '@/features/weeks/use-selected-week';
import { WeekPicker } from '@/features/weeks/week-picker';
import { WeekStatusBadge } from '@/features/weeks/week-status-badge';
import { formatCents } from '@/lib/format';
import { requestErrorMessage } from '@/lib/request-error';
import { ExpenseDialog } from './expense-dialog';
import { CATEGORY_LABELS, PAYMENT_LABELS } from './labels';
import { useCancelExpense, useExpenses, useReviewExpense, type Expense } from './use-expenses';

const counts = (expense: Expense) => expense.cancelledAt === null;
const isCash = (expense: Expense) => expense.paymentMethod !== 'company_paid';

/**
 * Sprint 5: the week's site expenses. Capture gives the folio for the ticket; the list is where
 * they are checked against the tickets and marked as reviewed (BR-11, BR-12).
 */
export function ExpensesPage() {
  const { weeks, selected, select, isPending: weeksPending } = useSelectedWeek();
  const weekId = selected?.week.id ?? null;
  const { data: expenses, isPending } = useExpenses(weekId);
  const review = useReviewExpense();
  const cancel = useCancelExpense();

  const [capturing, setCapturing] = useState(false);
  const [cancelling, setCancelling] = useState<Expense | null>(null);

  const open = selected?.week.status === 'open';
  const rows = expenses ?? [];
  const live = rows.filter(counts);
  const sum = (list: Expense[]) => list.reduce((total, expense) => total + expense.amountCents, 0);

  const sites = new Map(rows.map((expense) => [expense.site.id, expense.site.name]));
  const supervisors = new Map(
    rows.flatMap((expense) =>
      expense.site.supervisor ? [[expense.site.supervisor.id, expense.site.supervisor.name]] : [],
    ),
  );
  const filterItems: Record<string, string> = {
    todos: 'Todos',
    pendiente: 'Sin revisar',
    revisado: 'Revisados',
    cancelado: 'Cancelados',
    ...Object.fromEntries([...sites].map(([id, name]) => [`obra:${id}`, name])),
    ...Object.fromEntries([...supervisors].map(([id, name]) => [`residente:${id}`, name])),
  };

  const columns: RecordColumn<Expense>[] = [
    {
      key: 'obra',
      label: 'Obra',
      icon: <Buildings aria-hidden />,
      width: 220,
      cell: (expense) => (
        <div className="flex flex-col">
          <span>{expense.site.name}</span>
          {expense.site.supervisor ? (
            <span className="text-xs text-muted-foreground">{expense.site.supervisor.name}</span>
          ) : null}
        </div>
      ),
      sort: (expense) => expense.site.name,
    },
    {
      key: 'categoria',
      label: 'Categoría',
      icon: <Tag aria-hidden />,
      cell: (expense) => (
        <div className="flex flex-col">
          <span>{CATEGORY_LABELS[expense.category]}</span>
          {expense.description ? (
            <span
              className="max-w-56 truncate text-xs text-muted-foreground"
              title={expense.description}
            >
              {expense.description}
            </span>
          ) : null}
        </div>
      ),
      sort: (expense) => CATEGORY_LABELS[expense.category],
    },
    {
      key: 'pago',
      label: 'Pagó',
      icon: <User aria-hidden />,
      cell: (expense) => expense.paidBy,
      sort: (expense) => expense.paidBy,
    },
    {
      key: 'forma',
      label: 'Forma de pago',
      icon: <Wallet aria-hidden />,
      cell: (expense) => PAYMENT_LABELS[expense.paymentMethod],
      sort: (expense) => expense.paymentMethod,
    },
    {
      key: 'monto',
      label: 'Monto',
      icon: <CurrencyDollar aria-hidden />,
      align: 'right',
      width: 140,
      total: (rows) => formatCents(sum(rows)),
      headClass: 'text-right',
      cellClass: 'text-right tabular-nums',
      cell: (expense) => formatCents(expense.amountCents),
      sort: (expense) => expense.amountCents,
    },
    {
      key: 'estado',
      label: 'Estado',
      icon: <CircleHalf aria-hidden />,
      // Two pills side by side at most (estado + "Tardío"): the widest pair is 170 px, plus the
      // cell's padding. Narrower, the second pill is cut off with no sign that it is there.
      width: 200,
      cell: (expense) => <ExpenseStatus expense={expense} />,
      sort: (expense) => (expense.cancelledAt ? 2 : expense.status === 'reviewed' ? 1 : 0),
    },
  ];

  return (
    <CatalogPageShell>
      {!weeksPending && weekId === null ? (
        <p className="text-sm text-muted-foreground">
          Todavía no hay semanas. Registra un gasto para abrir la primera.
        </p>
      ) : (
        <RecordTable<Expense>
          leading={
            <>
              <WeekPicker weeks={weeks} selected={selected} onSelect={select} />
              {selected ? <WeekStatusBadge status={selected.week.status} /> : null}
            </>
          }
          actions={
            <Button size="sm" onClick={() => setCapturing(true)}>
              <Plus aria-hidden />
              Registrar gasto
            </Button>
          }
          metrics={[
            { label: 'Total', value: formatCents(sum(live)), spark: [] },
            { label: 'En efectivo', value: formatCents(sum(live.filter(isCash))), spark: [] },
            {
              label: 'Pagado por la empresa',
              value: formatCents(sum(live.filter((e) => !isCash(e)))),
              spark: [],
            },
            {
              label: 'Sin revisar',
              value: String(live.filter((e) => e.status === 'pending').length),
              spark: [],
            },
          ]}
          hidePeriodFilter
          filterItems={filterItems}
          filterGroups={[
            { label: 'Estado', keys: ['pendiente', 'revisado', 'cancelado'] },
            { label: 'Obra', keys: [...sites.keys()].map((id) => `obra:${id}`) },
            { label: 'Residente', keys: [...supervisors.keys()].map((id) => `residente:${id}`) },
          ]}
          matchesFilter={(expense, filter) => {
            if (filter === 'todos') return true;
            if (filter === 'cancelado') return !counts(expense);
            if (filter === 'pendiente' || filter === 'revisado') {
              return (
                counts(expense) &&
                expense.status === (filter === 'pendiente' ? 'pending' : 'reviewed')
              );
            }
            const [kind, id] = filter.split(':');
            return kind === 'obra' ? expense.site.id === id : expense.site.supervisor?.id === id;
          }}
          matchesSearch={(expense, query) => {
            const needle = query.trim().toLowerCase();
            return (
              expense.referenceNumber.toLowerCase().includes(needle) ||
              // "7" or "0007" finds G-0007.
              expense.referenceNumber.replace(/^G-0*/, '').startsWith(needle.replace(/^g-?0*/, ''))
            );
          }}
          searchPlaceholder="Buscar por folio…"
          primaryHeader="Folio"
          primaryIcon={<Receipt aria-hidden />}
          primaryCell={(expense) => <span className="font-mono">{expense.referenceNumber}</span>}
          primarySort={(expense) => expense.referenceNumber}
          // TODO(rgf-ds): DS-12, use the exported PRIMARY_SORT_KEY once there is one.
          defaultSort={{ key: '__primary__', dir: 'desc' }}
          columns={columns}
          rows={rows}
          loading={weeksPending || isPending}
          getRowId={(expense) => expense.id}
          isRowCancelled={(expense) => !counts(expense)}
          rowActions={
            open
              ? (expense) =>
                  counts(expense) ? (
                    <>
                      {expense.status === 'pending' ? (
                        <DropdownMenuItem
                          onClick={() =>
                            review.mutate(expense.id, {
                              onSuccess: () => toast.success(`${expense.referenceNumber} revisado`),
                              onError: (error) => toast.error(requestErrorMessage(error)),
                            })
                          }
                        >
                          Marcar como revisado
                        </DropdownMenuItem>
                      ) : null}
                      <DropdownMenuItem
                        variant="destructive"
                        onClick={() => setCancelling(expense)}
                      >
                        Cancelar gasto
                      </DropdownMenuItem>
                    </>
                  ) : null
              : undefined
          }
          entityPlural="gastos"
          emptyDescription="Los gastos de la semana aparecen aquí con su folio, listos para revisar."
        />
      )}

      <ExpenseDialog
        open={capturing}
        onOpenChange={setCapturing}
        onSaved={(expense) => select(expense.weekId)}
      />
      <ReasonDialog
        open={cancelling !== null}
        onOpenChange={(next) => {
          if (!next) {
            setCancelling(null);
            cancel.reset();
          }
        }}
        title={`Cancelar ${cancelling?.referenceNumber ?? 'gasto'}`}
        description="Deja de sumar a la obra y al efectivo. El folio no se vuelve a usar: ya está en el ticket."
        confirmLabel="Cancelar gasto"
        pending={cancel.isPending}
        error={requestErrorMessage(cancel.error)}
        onConfirm={(reason) =>
          cancelling &&
          cancel.mutate(
            { id: cancelling.id, reason },
            {
              onSuccess: () => {
                toast.success(`${cancelling.referenceNumber} cancelado`);
                setCancelling(null);
              },
            },
          )
        }
      />
    </CatalogPageShell>
  );
}

function ExpenseStatus({ expense }: { expense: Expense }) {
  return (
    <div className="flex items-center gap-1">
      {expense.cancelledAt ? (
        <StatusPill tone="danger" title={expense.cancelReason ?? undefined}>
          Cancelado
        </StatusPill>
      ) : expense.status === 'reviewed' ? (
        <StatusPill tone="success">Revisado</StatusPill>
      ) : (
        <StatusPill tone="warning">Sin revisar</StatusPill>
      )}
      {expense.isLate ? (
        <StatusPill tone="info" title="Se registró después del corte del viernes.">
          Tardío
        </StatusPill>
      ) : null}
    </div>
  );
}
