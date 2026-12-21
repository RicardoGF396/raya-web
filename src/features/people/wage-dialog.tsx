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
  Input,
  Textarea,
} from 'rgf-ds';
import { useAuthorizeWage } from './use-people';
import { ApiError } from '@/lib/api-client';
import { formatCents } from '@/lib/format';
import { mondayOf } from '@/lib/week';

interface WageDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workerId: string;
  payLineId: string;
  currentWageCents: number | null;
}

/// Pesos as typed, to integer cents. Rounded because a wage is never a fraction of a centavo.
function toCents(input: string): number | null {
  const cleaned = input.replace(/[$\s,]/g, '');
  if (cleaned === '') return null;
  const amount = Number(cleaned);
  if (!Number.isFinite(amount)) return null;
  return Math.round(amount * 100);
}

/**
 * Authorizing a wage. BR-06 makes the three authorization fields the point of the form, not an
 * afterthought: without them the API refuses, and it should.
 */
export function WageDialog({
  open,
  onOpenChange,
  workerId,
  payLineId,
  currentWageCents,
}: WageDialogProps) {
  const authorize = useAuthorizeWage(workerId);

  const [amount, setAmount] = useState('');
  const [effectiveWeekStart, setEffectiveWeekStart] = useState(() => mondayOf());
  const [authorizedBy, setAuthorizedBy] = useState('');
  const [reason, setReason] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);

  const close = () => {
    setAmount('');
    setAuthorizedBy('');
    setReason('');
    setFieldError(null);
    authorize.reset();
    onOpenChange(false);
  };

  const submit = () => {
    const amountCents = toCents(amount);
    if (amountCents === null) {
      setFieldError('Escribe el sueldo.');
      return;
    }
    if (amountCents <= 0) {
      setFieldError('El sueldo debe ser mayor que cero.');
      return;
    }
    if (authorizedBy.trim() === '') {
      setFieldError('Escribe quién lo autorizó.');
      return;
    }
    if (effectiveWeekStart === '') {
      setFieldError('Elige desde qué semana aplica.');
      return;
    }
    setFieldError(null);

    authorize.mutate(
      {
        payLineId,
        amountCents,
        // Whatever day was picked, the wage applies from that week's Monday (BR-01).
        effectiveWeekStart: mondayOf(effectiveWeekStart),
        authorizedBy: authorizedBy.trim(),
        reason: reason.trim() === '' ? null : reason.trim(),
      },
      { onSuccess: close },
    );
  };

  const requestError =
    authorize.error instanceof ApiError
      ? authorize.error.message
      : authorize.error instanceof Error
        ? 'Ocurrió un error. Intenta de nuevo.'
        : null;

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cambiar sueldo</DialogTitle>
          <DialogDescription>Un sueldo no se edita: se autoriza uno nuevo y el anterior queda en el historial.</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <Field>
            <FieldLabel htmlFor="wage-amount">Sueldo semanal</FieldLabel>
            <Input
              id="wage-amount"
              inputMode="decimal"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="0.00"
            />
            {currentWageCents !== null ? (
              <FieldDescription>
                {`Ahora: ${formatCents(currentWageCents)}`}
              </FieldDescription>
            ) : null}
          </Field>

          <Field>
            <FieldLabel htmlFor="wage-week">Desde la semana del</FieldLabel>
            <Input
              id="wage-week"
              type="date"
              value={effectiveWeekStart}
              onChange={(event) => setEffectiveWeekStart(event.target.value)}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="wage-authorized-by">Quién lo autorizó</FieldLabel>
            <Input
              id="wage-authorized-by"
              value={authorizedBy}
              onChange={(event) => setAuthorizedBy(event.target.value)}
              placeholder="Nombre de quien autoriza"
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="wage-reason">Motivo</FieldLabel>
            <Textarea
              id="wage-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Por qué cambia"
              rows={2}
            />
          </Field>

          {fieldError ? <FieldError>{fieldError}</FieldError> : null}
          {requestError ? (
            <p className="text-sm text-destructive" role="alert">
              {requestError}
            </p>
          ) : null}
        </div>

        <DialogFooter showCloseButton={false}>
          <Button variant="outline" onClick={close} disabled={authorize.isPending}>Cancelar</Button>
          <Button onClick={submit} disabled={authorize.isPending}>
            {authorize.isPending ? 'Autorizando…' : 'Autorizar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
