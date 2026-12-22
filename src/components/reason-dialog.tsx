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
  Textarea,
} from 'rgf-ds';

interface ReasonDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  pending: boolean;
  error: string | null;
  onConfirm: (reason: string) => void;
}

/**
 * Asks why before something is cancelled. Nothing in Raya is deleted: a cancelled record stays
 * readable, and the reason goes into its history (BR-16).
 */
export function ReasonDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  pending,
  error,
  onConfirm,
}: ReasonDialogProps) {
  const [reason, setReason] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);

  const close = () => {
    setReason('');
    setFieldError(null);
    onOpenChange(false);
  };

  const submit = () => {
    if (reason.trim().length < 5) {
      setFieldError('Escribe el motivo.');
      return;
    }
    setFieldError(null);
    onConfirm(reason.trim());
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <Field>
          <FieldLabel htmlFor="cancel-reason">Motivo</FieldLabel>
          <Textarea
            id="cancel-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Por ejemplo: se capturó dos veces"
            rows={2}
          />
          {fieldError ? <FieldError>{fieldError}</FieldError> : null}
        </Field>
        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
        <DialogFooter showCloseButton={false}>
          <Button variant="outline" onClick={close} disabled={pending}>
            Volver
          </Button>
          <Button variant="destructive" onClick={submit} disabled={pending}>
            {pending ? 'Cancelando…' : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
