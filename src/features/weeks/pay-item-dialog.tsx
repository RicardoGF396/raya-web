import { useState } from 'react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
  toast,
} from 'rgf-ds';
import { Input } from '@/components/input';
import { useSites } from '@/features/catalog/use-catalog';
import { formatCents } from '@/lib/format';
import { parsePesos } from '@/lib/money';
import { requestErrorMessage } from '@/lib/request-error';
import { PAY_ITEM_LABELS, useCreatePayItem, type PayItemInput } from './use-pay-items';
import type { PersonPay } from './use-weeks';

type PayItemType = PayItemInput['type'];

interface PayItemDialogProps {
  weekId: string;
  person: PersonPay | null;
  siteNames: Map<string, string>;
  onClose: () => void;
}

const TYPES = Object.keys(PAY_ITEM_LABELS) as PayItemType[];

/**
 * A concept for one person this week (BR-10): transport allowance, bonus, back pay, shortage or
 * extra, charged to a site, with its reason. The amount is typed positive; a shortage subtracts.
 */
export function PayItemDialog({ weekId, person, siteNames, onClose }: PayItemDialogProps) {
  const create = useCreatePayItem();
  const { data: activeSites } = useSites();

  const lines = person?.lines ?? [];
  const [payLineId, setPayLineId] = useState('');
  const [siteId, setSiteId] = useState('');
  const [type, setType] = useState<PayItemType | ''>('');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);

  const line = lines.find((candidate) => candidate.payLineId === payLineId) ?? lines[0];
  // The sites the person worked at this week first; any active site if they worked at none.
  const worked = (line?.sites ?? []).flatMap((share) =>
    share.siteId ? [{ id: share.siteId, name: siteNames.get(share.siteId) ?? '—' }] : [],
  );
  const siteOptions =
    worked.length > 0
      ? worked
      : (activeSites ?? []).map((site) => ({ id: site.id, name: site.name }));
  const chosenSite = siteId || (siteOptions.length === 1 ? siteOptions[0]!.id : '');

  const close = () => {
    setPayLineId('');
    setSiteId('');
    setType('');
    setAmount('');
    setReason('');
    setFieldError(null);
    create.reset();
    onClose();
  };

  const submit = () => {
    const amountCents = parsePesos(amount);
    const missing = !chosenSite
      ? 'Elige la obra.'
      : !type
        ? 'Elige el concepto.'
        : amountCents === null || amountCents <= 0
          ? 'Escribe un monto mayor que cero.'
          : reason.trim().length < 3
            ? 'Escribe el motivo.'
            : null;
    if (missing || !line || !type || amountCents === null) {
      setFieldError(missing);
      return;
    }
    setFieldError(null);
    create.mutate(
      {
        weekId,
        payLineId: line.payLineId,
        siteId: chosenSite,
        type,
        amountCents,
        reason: reason.trim(),
      },
      {
        onSuccess: (item) => {
          toast.success(
            `${PAY_ITEM_LABELS[item.type]} de ${formatCents(item.amountCents)} agregado`,
          );
          close();
        },
      },
    );
  };

  return (
    <Dialog open={person !== null} onOpenChange={(next) => (next ? undefined : close())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Agregar concepto</DialogTitle>
          <DialogDescription>{person?.workerName}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          {lines.length > 1 ? (
            <Field>
              <FieldLabel>Puesto</FieldLabel>
              <Select
                items={lines.map((candidate) => ({
                  value: candidate.payLineId,
                  label: candidate.position,
                }))}
                value={line?.payLineId ?? null}
                onValueChange={(value) => {
                  setPayLineId(String(value ?? ''));
                  setSiteId('');
                }}
              >
                <SelectTrigger aria-label="Puesto">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {lines.map((candidate) => (
                    <SelectItem key={candidate.payLineId} value={candidate.payLineId}>
                      {candidate.position}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          ) : null}

          <div className="grid grid-cols-2 gap-4">
            <Field>
              <FieldLabel>Concepto</FieldLabel>
              <Select
                items={TYPES.map((value) => ({ value, label: PAY_ITEM_LABELS[value] }))}
                value={type || null}
                onValueChange={(value) => setType((value ?? '') as PayItemType | '')}
              >
                <SelectTrigger aria-label="Concepto">
                  <SelectValue placeholder="Elige uno" />
                </SelectTrigger>
                <SelectContent>
                  {TYPES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {PAY_ITEM_LABELS[value]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {type === 'shortage' ? (
                <FieldDescription>Se resta del sobre.</FieldDescription>
              ) : null}
            </Field>
            <Field>
              <FieldLabel htmlFor="pay-item-amount">Monto</FieldLabel>
              <Input
                id="pay-item-amount"
                inputMode="decimal"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                placeholder="0.00"
              />
            </Field>
          </div>

          <Field>
            <FieldLabel>Obra</FieldLabel>
            <Select
              items={siteOptions.map((site) => ({ value: site.id, label: site.name }))}
              value={chosenSite || null}
              onValueChange={(value) => setSiteId(String(value ?? ''))}
            >
              <SelectTrigger aria-label="Obra">
                <SelectValue placeholder="Elige una obra" />
              </SelectTrigger>
              <SelectContent>
                {siteOptions.map((site) => (
                  <SelectItem key={site.id} value={site.id}>
                    {site.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <Field>
            <FieldLabel htmlFor="pay-item-reason">Motivo</FieldLabel>
            <Textarea
              id="pay-item-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Por qué se paga o se descuenta"
              rows={2}
            />
          </Field>

          {fieldError ? <FieldError>{fieldError}</FieldError> : null}
          {create.error ? (
            <p className="text-sm text-destructive" role="alert">
              {requestErrorMessage(create.error)}
            </p>
          ) : null}
        </div>

        <DialogFooter showCloseButton={false}>
          <Button variant="outline" onClick={close} disabled={create.isPending}>
            Cancelar
          </Button>
          <Button onClick={submit} disabled={create.isPending}>
            {create.isPending ? 'Guardando…' : 'Agregar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
