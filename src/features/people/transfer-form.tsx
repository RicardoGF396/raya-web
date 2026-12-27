import { useState } from 'react';
import {
  DatePicker,
  Field,
  FieldError,
  FieldLabel,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from 'rgf-ds';
import { DrawerForm } from './drawer-form';
import { useCreateTransfer } from './use-people';
import { useSites } from '@/features/catalog/use-catalog';
import { todayInMexico } from '@/lib/week';
import { ApiError } from '@/lib/api-client';

interface TransferFormProps {
  workerId: string;
  workerName: string;
  payLineId: string;
  currentSiteId: string | null;
  /// Back to the ficha: after moving, and on Cancelar or Escape.
  onDone: () => void;
}

/** Moving somebody, inside their drawer: the destination, the day it starts, and why. */
export function TransferForm({
  workerId,
  workerName,
  payLineId,
  currentSiteId,
  onDone,
}: TransferFormProps) {
  const { data: sites } = useSites();
  const transfer = useCreateTransfer(workerId);

  const [toSiteId, setToSiteId] = useState('');
  const [effectiveDate, setEffectiveDate] = useState<string | null>(() => todayInMexico());
  const [reason, setReason] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);

  // Somebody cannot be moved to where they already are.
  const options = (sites ?? []).filter((site) => site.id !== currentSiteId);

  const submit = () => {
    if (toSiteId === '') {
      setFieldError('Elige la obra destino.');
      return;
    }
    if (!effectiveDate) {
      setFieldError('Elige desde qué día aplica.');
      return;
    }
    setFieldError(null);

    transfer.mutate(
      { payLineId, toSiteId, effectiveDate, reason: reason.trim() === '' ? null : reason.trim() },
      { onSuccess: onDone },
    );
  };

  const requestError =
    transfer.error instanceof ApiError
      ? transfer.error.message
      : transfer.error instanceof Error
        ? 'Ocurrió un error. Intenta de nuevo.'
        : null;

  return (
    <DrawerForm
      backLabel={workerName}
      title="Mover de obra"
      description={`${workerName} dejará de cargarse a su obra actual desde el día que elijas. Los días anteriores no cambian.`}
      submitLabel="Mover"
      submittingLabel="Moviendo…"
      submitting={transfer.isPending}
      onBack={onDone}
      onSubmit={submit}
    >
      <Field>
        <FieldLabel>Obra destino</FieldLabel>
        <Select
          items={options.map((site) => ({ value: site.id, label: site.name }))}
          value={toSiteId || null}
          onValueChange={(value) => setToSiteId(String(value ?? ''))}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Elige una obra" />
          </SelectTrigger>
          <SelectContent>
            {options.map((site) => (
              <SelectItem key={site.id} value={site.id}>
                {site.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>

      <Field>
        <FieldLabel htmlFor="transfer-date">Desde qué día</FieldLabel>
        <DatePicker id="transfer-date" value={effectiveDate} onChange={setEffectiveDate} />
      </Field>

      <Field>
        <FieldLabel htmlFor="transfer-reason">Motivo</FieldLabel>
        <Textarea
          id="transfer-reason"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder="Por qué se mueve"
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
