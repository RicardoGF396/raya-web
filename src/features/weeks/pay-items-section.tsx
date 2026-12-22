import { useState } from 'react';
import { Buildings, ChatText, CurrencyDollar, Tag, User } from '@phosphor-icons/react';
import { DropdownMenuItem, toast } from 'rgf-ds';
import { RecordTable, type RecordColumn } from '@/components/record-table/record-table';
import { ReasonDialog } from '@/components/reason-dialog';
import { formatCents } from '@/lib/format';
import { requestErrorMessage } from '@/lib/request-error';
import {
  PAY_ITEM_LABELS,
  signedPayItem,
  useCancelPayItem,
  usePayItems,
  type PayItem,
} from './use-pay-items';

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const live = (items: PayItem[]) => items.filter((item) => item.cancelledAt === null);

/**
 * The week's concepts one by one (BR-10), so each amount in the Conceptos column can be traced to
 * its reason. A cancelled one stays listed, struck through, with why.
 */
export function PayItemsTab({ weekId, editable }: { weekId: string; editable: boolean }) {
  const { data: items, isPending } = usePayItems(weekId);
  const cancel = useCancelPayItem();
  const [cancelling, setCancelling] = useState<PayItem | null>(null);
  const rows = items ?? [];
  const counted = live(rows);

  const columns: RecordColumn<PayItem>[] = [
    {
      key: 'concepto',
      label: 'Concepto',
      icon: <Tag aria-hidden />,
      width: 160,
      cell: (item) => PAY_ITEM_LABELS[item.type],
      sort: (item) => PAY_ITEM_LABELS[item.type],
    },
    {
      key: 'obra',
      label: 'Obra',
      icon: <Buildings aria-hidden />,
      width: 200,
      cell: (item) => item.site.name,
      sort: (item) => item.site.name,
    },
    {
      key: 'motivo',
      label: 'Motivo',
      icon: <ChatText aria-hidden />,
      width: 280,
      cell: (item) => (
        <span
          className="truncate"
          title={
            item.cancelledAt ? `Cancelado: ${item.cancelReason ?? ''}` : (item.reason ?? undefined)
          }
        >
          {item.reason}
        </span>
      ),
    },
    {
      key: 'monto',
      label: 'Monto',
      icon: <CurrencyDollar aria-hidden />,
      align: 'right',
      width: 140,
      cell: (item) => formatCents(signedPayItem(item)),
      sort: (item) => signedPayItem(item),
      total: (shown) => formatCents(sum(shown.map(signedPayItem))),
    },
  ];

  return (
    <>
      <RecordTable<PayItem>
        metrics={[
          { label: 'Conceptos', value: String(counted.length), spark: [] },
          {
            label: 'Suman al sobre',
            value: formatCents(sum(counted.map(signedPayItem))),
            spark: [],
          },
          {
            label: 'Cancelados',
            value: String(rows.length - counted.length),
            spark: [],
          },
        ]}
        filterItems={{ vigentes: 'Vigentes', todos: 'Todos', cancelados: 'Cancelados' }}
        matchesFilter={(item, filter) =>
          filter === 'todos'
            ? true
            : filter === 'cancelados'
              ? item.cancelledAt !== null
              : item.cancelledAt === null
        }
        matchesSearch={(item, query) =>
          `${item.payLine.worker.fullName} ${item.site.name} ${item.reason ?? ''} ${PAY_ITEM_LABELS[item.type]}`
            .toLowerCase()
            .includes(query.toLowerCase())
        }
        searchPlaceholder="Buscar por persona, obra o motivo…"
        primaryHeader="Persona"
        primaryIcon={<User aria-hidden />}
        primaryCell={(item) => (
          <span className="flex min-w-0 items-center gap-2">
            <span className="truncate">{item.payLine.worker.fullName}</span>
            <span className="truncate text-xs font-normal text-muted-foreground">
              {item.payLine.position}
            </span>
          </span>
        )}
        primarySort={(item) => item.payLine.worker.fullName}
        columns={columns}
        rows={rows}
        loading={isPending}
        getRowId={(item) => item.id}
        isRowCancelled={(item) => item.cancelledAt !== null}
        rowActions={
          editable
            ? (item) =>
                item.cancelledAt === null ? (
                  <DropdownMenuItem variant="destructive" onClick={() => setCancelling(item)}>
                    Cancelar concepto
                  </DropdownMenuItem>
                ) : null
            : undefined
        }
        entityPlural="conceptos"
        storageKey="semana-conceptos"
        emptyDescription="Los conceptos (pasajes, bonos, faltantes…) se agregan desde el menú de cada persona, en Personas."
      />

      <ReasonDialog
        open={cancelling !== null}
        onOpenChange={(next) => {
          if (!next) {
            setCancelling(null);
            cancel.reset();
          }
        }}
        title="Cancelar concepto"
        description="Deja de contar en el sobre y en la obra. Queda en la lista, tachado."
        confirmLabel="Cancelar concepto"
        pending={cancel.isPending}
        error={requestErrorMessage(cancel.error)}
        onConfirm={(reason) =>
          cancelling &&
          cancel.mutate(
            { id: cancelling.id, reason },
            {
              onSuccess: () => {
                toast.success('Concepto cancelado');
                setCancelling(null);
              },
            },
          )
        }
      />
    </>
  );
}
