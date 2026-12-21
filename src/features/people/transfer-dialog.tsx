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
  FieldError,
  FieldLabel,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from 'rgf-ds';
import { useCreateTransfer } from './use-people';
import { useSites } from '@/features/catalog/use-catalog';
import { todayInMexico } from '@/lib/week';
import { ApiError } from '@/lib/api-client';

interface TransferDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workerId: string;
  workerName: string;
  payLineId: string;
  currentSiteId: string | null;
}

/** Moving somebody: the destination, the day it starts, and why. */
export function TransferDialog({
  open,
  onOpenChange,
  workerId,
  workerName,
  payLineId,
  currentSiteId,
}: TransferDialogProps) {
  const { data: sites } = useSites();
  const transfer = useCreateTransfer(workerId);

  const [toSiteId, setToSiteId] = useState('');
  const [effectiveDate, setEffectiveDate] = useState(() => todayInMexico());
  const [reason, setReason] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);

  // Somebody cannot be moved to where they already are.
  const options = (sites ?? []).filter((site) => site.id !== currentSiteId);

  const close = () => {
    setToSiteId('');
    setReason('');
    setFieldError(null);
    transfer.reset();
    onOpenChange(false);
  };

  const submit = () => {
    if (toSiteId === '') {
      setFieldError('Elige la obra destino.');
      return;
    }
    if (effectiveDate === '') {
      setFieldError('Elige desde qué día aplica.');
      return;
    }
    setFieldError(null);

    transfer.mutate(
      { payLineId, toSiteId, effectiveDate, reason: reason.trim() === '' ? null : reason.trim() },
      { onSuccess: close },
    );
  };

  const requestError =
    transfer.error instanceof ApiError
      ? transfer.error.message
      : transfer.error instanceof Error
        ? 'Ocurrió un error. Intenta de nuevo.'
        : null;

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Mover de obra</DialogTitle>
          <DialogDescription>
            {`${workerName} dejará de cargarse a su obra actual desde el día que elijas. Los días anteriores no cambian.`}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <Field>
            <FieldLabel>Obra destino</FieldLabel>
            <Select
              items={options.map((site) => ({ value: site.id, label: site.name }))}
              value={toSiteId || null}
              onValueChange={(value) => setToSiteId(String(value ?? ''))}
            >
              <SelectTrigger>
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
            <Input
              id="transfer-date"
              type="date"
              value={effectiveDate}
              onChange={(event) => setEffectiveDate(event.target.value)}
            />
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
        </div>

        <DialogFooter showCloseButton={false}>
          <Button variant="outline" onClick={close} disabled={transfer.isPending}>Cancelar</Button>
          <Button onClick={submit} disabled={transfer.isPending}>
            {transfer.isPending ? 'Moviendo…' : 'Mover'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
