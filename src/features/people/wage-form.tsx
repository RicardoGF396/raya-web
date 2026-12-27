import { useState } from 'react';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  Textarea,
} from 'rgf-ds';
import { DrawerForm } from './drawer-form';
import { useAuthorizeWage } from './use-people';
import { WeekNavigator } from '@/features/weeks/week-navigator';
import { useWeekSummaries } from '@/features/weeks/use-weeks';
import { ApiError } from '@/lib/api-client';
import { formatCents } from '@/lib/format';
import { parsePesos } from '@/lib/money';
import { mondayOf } from '@/lib/week';

interface WageFormProps {
  workerId: string;
  workerName: string;
  payLineId: string;
  currentWageCents: number | null;
  /// Back to the ficha: after authorizing, and on Cancelar or Escape.
  onDone: () => void;
}

/**
 * Authorizing a wage, inside the person's drawer. BR-06 makes the three authorization fields the
 * point of the form, not an afterthought: without them the API refuses, and it should.
 */
export function WageForm({
  workerId,
  workerName,
  payLineId,
  currentWageCents,
  onDone,
}: WageFormProps) {
  const authorize = useAuthorizeWage(workerId);
  const weeks = useWeekSummaries();

  const [amount, setAmount] = useState('');
  // A wage applies from a Monday (BR-01), so the field picks weeks, never loose days.
  const [effectiveWeekStart, setEffectiveWeekStart] = useState(() => mondayOf());
  const [authorizedBy, setAuthorizedBy] = useState('');
  const [reason, setReason] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);

  const firstWage = currentWageCents === null;

  const submit = () => {
    const amountCents = parsePesos(amount);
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
    setFieldError(null);

    authorize.mutate(
      {
        payLineId,
        amountCents,
        effectiveWeekStart,
        authorizedBy: authorizedBy.trim(),
        reason: reason.trim() === '' ? null : reason.trim(),
      },
      { onSuccess: onDone },
    );
  };

  const requestError =
    authorize.error instanceof ApiError
      ? authorize.error.message
      : authorize.error instanceof Error
        ? 'Ocurrió un error. Intenta de nuevo.'
        : null;

  return (
    <DrawerForm
      backLabel={workerName}
      title={firstWage ? 'Autorizar sueldo' : 'Cambiar sueldo'}
      description={
        firstWage
          ? 'El sueldo semanal que se le pagará desde la semana que elijas.'
          : 'Un sueldo no se edita: se autoriza uno nuevo y el anterior queda en el historial.'
      }
      submitLabel="Autorizar"
      submittingLabel="Autorizando…"
      submitting={authorize.isPending}
      onBack={onDone}
      onSubmit={submit}
    >
      <Field>
        <FieldLabel htmlFor="wage-amount">Sueldo semanal</FieldLabel>
        <InputGroup>
          <InputGroupAddon>$</InputGroupAddon>
          <InputGroupInput
            id="wage-amount"
            autoFocus
            inputMode="decimal"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            placeholder="0.00"
          />
        </InputGroup>
        {currentWageCents !== null ? (
          <FieldDescription>{`Ahora: ${formatCents(currentWageCents)}`}</FieldDescription>
        ) : null}
      </Field>

      <Field>
        <FieldLabel>Desde la semana</FieldLabel>
        <WeekNavigator
          monday={effectiveWeekStart}
          weeks={weeks.data}
          onChange={setEffectiveWeekStart}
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
    </DrawerForm>
  );
}
