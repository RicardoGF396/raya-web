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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
  toast,
} from 'rgf-ds';
import { Input } from '@/components/input';
import { useSupervisors } from '@/features/catalog/use-catalog';
import { parsePesos } from '@/lib/money';
import { requestErrorMessage } from '@/lib/request-error';
import { useCreateAgreement, type Agreement } from './use-agreements';

interface AgreementDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (agreement: Agreement) => void;
}

/// A new agreement starts pending; only an approved one is paid (BR-14).
export function AgreementDialog({ open, onOpenChange, onSaved }: AgreementDialogProps) {
  const create = useCreateAgreement();
  const { data: supervisors } = useSupervisors();

  const [supervisorId, setSupervisorId] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [beneficiary, setBeneficiary] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);

  const close = () => {
    setSupervisorId('');
    setDescription('');
    setAmount('');
    setBeneficiary('');
    setFieldError(null);
    create.reset();
    onOpenChange(false);
  };

  const submit = () => {
    const amountCents = parsePesos(amount);
    const missing = !supervisorId
      ? 'Elige el residente.'
      : description.trim().length < 3
        ? 'Describe el acuerdo.'
        : amountCents === null || amountCents <= 0
          ? 'Escribe un monto mayor que cero.'
          : null;
    if (missing || amountCents === null) {
      setFieldError(missing);
      return;
    }
    setFieldError(null);
    create.mutate(
      {
        supervisorId,
        description: description.trim(),
        amountCents,
        beneficiary: beneficiary.trim() === '' ? null : beneficiary.trim(),
      },
      {
        onSuccess: (agreement) => {
          toast.success(
            agreement.isLate
              ? 'Acuerdo registrado en la semana siguiente (después del corte)'
              : 'Acuerdo registrado',
          );
          onSaved(agreement);
          close();
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Registrar acuerdo</DialogTitle>
          <DialogDescription>
            Un gasto fuera de la obra pactado con el ingeniero. No suma a ninguna obra; se paga solo
            si se autoriza.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <Field>
            <FieldLabel>Residente</FieldLabel>
            <Select
              items={(supervisors ?? []).map((supervisor) => ({
                value: supervisor.id,
                label: supervisor.name,
              }))}
              value={supervisorId || null}
              onValueChange={(value) => setSupervisorId(String(value ?? ''))}
            >
              <SelectTrigger aria-label="Residente">
                <SelectValue placeholder="Elige un residente" />
              </SelectTrigger>
              <SelectContent>
                {(supervisors ?? []).map((supervisor) => (
                  <SelectItem key={supervisor.id} value={supervisor.id}>
                    {supervisor.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <Field>
            <FieldLabel htmlFor="agreement-description">Descripción</FieldLabel>
            <Textarea
              id="agreement-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Qué se acordó"
              rows={2}
            />
          </Field>

          <div className="grid grid-cols-2 gap-4">
            <Field>
              <FieldLabel htmlFor="agreement-amount">Monto</FieldLabel>
              <Input
                id="agreement-amount"
                inputMode="decimal"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                placeholder="0.00"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="agreement-beneficiary">Para quién</FieldLabel>
              <Input
                id="agreement-beneficiary"
                value={beneficiary}
                onChange={(event) => setBeneficiary(event.target.value)}
                placeholder="Opcional"
              />
            </Field>
          </div>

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
            {create.isPending ? 'Guardando…' : 'Registrar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
