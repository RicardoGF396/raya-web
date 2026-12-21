import { useState } from 'react';
import { WarningCircle } from '@phosphor-icons/react';
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldError,
  FieldLabel,
  Label,
  Spinner,
  Textarea,
  toast,
} from 'rgf-ds';
import { ApiError } from '@/lib/api-client';
import { formatWeekRange } from '@/lib/format';
import { pendingItemLabel, pendingTitle } from './pendings';
import { useCloseCheck, useCloseWeek } from './use-weeks';

interface CloseWeekDialogProps {
  weekId: string;
  startsOn: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/// Long lists (thirty people without an exit) are cut; the matrix has them all.
const ITEMS_SHOWN = 5;

/**
 * Closing a week (BR-09). What is still open is listed first. With nothing pending it closes on one
 * click; with anything pending Normis has to say she closes anyway, and why — that reason stays in
 * the history.
 */
export function CloseWeekDialog({ weekId, startsOn, open, onOpenChange }: CloseWeekDialogProps) {
  const check = useCloseCheck(weekId, open);
  const close = useCloseWeek(weekId);
  const [confirmed, setConfirmed] = useState(false);
  const [reason, setReason] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);

  const pendings = check.data?.pendings ?? [];
  const hasPendings = pendings.length > 0;

  const reset = () => {
    setConfirmed(false);
    setReason('');
    setFieldError(null);
    close.reset();
    onOpenChange(false);
  };

  const submit = () => {
    if (hasPendings && !confirmed) return setFieldError('Marca que quieres cerrar con pendientes.');
    if (hasPendings && reason.trim().length < 5)
      return setFieldError('Escribe por qué cierras con pendientes.');
    setFieldError(null);
    close.mutate(hasPendings ? { confirm: true, reason: reason.trim() } : {}, {
      onSuccess: () => {
        toast.success('Semana cerrada');
        reset();
      },
      onError: (error) => {
        // Something became pending between the check and the click: show the fresh list.
        if (error instanceof ApiError && error.code === 'close_has_pendings') void check.refetch();
      },
    });
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : reset())}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Cerrar la semana</DialogTitle>
          <DialogDescription>
            {formatWeekRange(startsOn)}. Al cerrarla, la nómina queda como se paga y ya no se edita:
            las correcciones entran como ajuste en la semana siguiente.
          </DialogDescription>
        </DialogHeader>

        {check.isPending ? (
          <Spinner className="size-4" aria-label="Revisando pendientes…" />
        ) : check.isError ? (
          <Alert variant="destructive">
            <AlertDescription>
              No pudimos revisar los pendientes. Cierra y vuelve a intentar.
            </AlertDescription>
          </Alert>
        ) : hasPendings ? (
          <div className="flex flex-col gap-4">
            <Alert>
              <WarningCircle aria-hidden />
              <AlertTitle>Hay pendientes</AlertTitle>
              <AlertDescription>
                <ul className="mt-1 flex flex-col gap-2">
                  {pendings.map((pending) => (
                    <li key={pending.code}>
                      <span className="font-medium text-foreground">{pendingTitle(pending)}</span>
                      {pending.items.some((item) => pendingItemLabel(item) !== '') ? (
                        <ul className="mt-0.5 text-muted-foreground">
                          {pending.items.slice(0, ITEMS_SHOWN).map((item, index) => (
                            <li key={index}>{pendingItemLabel(item)}</li>
                          ))}
                          {pending.items.length > ITEMS_SHOWN ? (
                            <li>y {pending.items.length - ITEMS_SHOWN} más</li>
                          ) : null}
                        </ul>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
            <div className="flex items-start gap-2">
              <Checkbox
                id="close-anyway"
                checked={confirmed}
                onCheckedChange={(checked) => setConfirmed(checked === true)}
              />
              <Label htmlFor="close-anyway" className="font-normal">
                Cerrar de todos modos
              </Label>
            </div>
            <Field>
              <FieldLabel htmlFor="close-reason">Motivo</FieldLabel>
              <Textarea
                id="close-reason"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Por ejemplo: la salida de Juan se confirmó por teléfono"
                maxLength={500}
              />
            </Field>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            No hay pendientes. La semana está lista para cerrarse.
          </p>
        )}

        {fieldError ? <FieldError>{fieldError}</FieldError> : null}
        {close.isError &&
        !(close.error instanceof ApiError && close.error.code === 'close_has_pendings') ? (
          <FieldError>{close.error.message}</FieldError>
        ) : null}

        <DialogFooter>
          <Button variant="outline" onClick={reset}>
            Cancelar
          </Button>
          <Button onClick={submit} disabled={check.isPending || check.isError || close.isPending}>
            {close.isPending ? <Spinner aria-hidden /> : null}
            {hasPendings ? 'Cerrar con pendientes' : 'Cerrar semana'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
