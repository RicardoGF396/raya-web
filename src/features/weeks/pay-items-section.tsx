import { useState } from 'react';
import {
  Button,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from 'rgf-ds';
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

/**
 * The week's concepts one by one (BR-10), so each amount in the Conceptos column can be traced to
 * its reason. A cancelled one stays listed, struck through, with why.
 */
export function PayItemsSection({ weekId, editable }: { weekId: string; editable: boolean }) {
  const { data: items } = usePayItems(weekId);
  const cancel = useCancelPayItem();
  const [cancelling, setCancelling] = useState<PayItem | null>(null);

  if (!items || items.length === 0) return null;

  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-base font-semibold">Conceptos</h2>
      <Table className="tabular-nums">
        <TableHeader>
          <TableRow>
            <TableHead>Persona</TableHead>
            <TableHead>Concepto</TableHead>
            <TableHead>Obra</TableHead>
            <TableHead>Motivo</TableHead>
            <TableHead className="text-right">Monto</TableHead>
            {editable ? <TableHead className="w-0" /> : null}
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item) => {
            const cancelled = item.cancelledAt !== null;
            return (
              <TableRow
                key={item.id}
                className={cancelled ? 'text-muted-foreground line-through' : undefined}
              >
                <TableCell>
                  {item.payLine.worker.fullName}
                  <span className="ml-1 text-xs text-muted-foreground">
                    {item.payLine.position}
                  </span>
                </TableCell>
                <TableCell>{PAY_ITEM_LABELS[item.type]}</TableCell>
                <TableCell>{item.site.name}</TableCell>
                <TableCell title={cancelled ? `Cancelado: ${item.cancelReason ?? ''}` : undefined}>
                  {item.reason}
                </TableCell>
                <TableCell className="text-right">{formatCents(signedPayItem(item))}</TableCell>
                {editable ? (
                  <TableCell>
                    {cancelled ? null : (
                      <Button variant="ghost" size="sm" onClick={() => setCancelling(item)}>
                        Cancelar
                      </Button>
                    )}
                  </TableCell>
                ) : null}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>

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
    </section>
  );
}
