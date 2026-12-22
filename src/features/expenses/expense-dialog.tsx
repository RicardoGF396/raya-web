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
} from 'rgf-ds';
import { Input } from '@/components/input';
import { useSites } from '@/features/catalog/use-catalog';
import { formatCents } from '@/lib/format';
import { parsePesos } from '@/lib/money';
import { requestErrorMessage } from '@/lib/request-error';
import { CATEGORY_LABELS, PAYMENT_HINTS, PAYMENT_LABELS } from './labels';
import { useCreateExpense, type Expense, type ExpenseInput } from './use-expenses';

interface ExpenseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /// Called once saved, so the list can move to the week the expense fell in.
  onSaved: (expense: Expense) => void;
}

type Category = ExpenseInput['category'];
type PaymentMethod = ExpenseInput['paymentMethod'];

const options = <T extends string>(labels: Record<T, string>) =>
  (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }));

/**
 * Quick capture of a site expense (BR-11). Once saved, the folio fills the dialog: it is what gets
 * written by hand on the paper ticket, so it has to be impossible to miss.
 */
export function ExpenseDialog({ open, onOpenChange, onSaved }: ExpenseDialogProps) {
  const create = useCreateExpense();
  const { data: sites } = useSites();

  const [siteId, setSiteId] = useState('');
  const [category, setCategory] = useState<Category | ''>('');
  const [amount, setAmount] = useState('');
  const [paidBy, setPaidBy] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | ''>('');
  const [description, setDescription] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [saved, setSaved] = useState<Expense | null>(null);

  const reset = () => {
    setSiteId('');
    setCategory('');
    setAmount('');
    setPaidBy('');
    setPaymentMethod('');
    setDescription('');
    setFieldError(null);
    setSaved(null);
    create.reset();
  };
  const close = () => {
    reset();
    onOpenChange(false);
  };

  const submit = () => {
    const amountCents = parsePesos(amount);
    const missing = !siteId
      ? 'Elige la obra.'
      : !category
        ? 'Elige la categoría.'
        : amountCents === null
          ? 'Escribe el monto.'
          : amountCents <= 0
            ? 'El monto debe ser mayor que cero.'
            : paidBy.trim() === ''
              ? 'Escribe quién pagó.'
              : !paymentMethod
                ? 'Elige la forma de pago.'
                : null;
    if (missing || !category || !paymentMethod || amountCents === null) {
      setFieldError(missing);
      return;
    }
    setFieldError(null);
    create.mutate(
      {
        siteId,
        category,
        amountCents,
        paidBy: paidBy.trim(),
        paymentMethod,
        description: description.trim() === '' ? null : description.trim(),
      },
      {
        onSuccess: (expense) => {
          setSaved(expense);
          onSaved(expense);
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DialogContent>
        {saved ? (
          <>
            <DialogHeader>
              <DialogTitle>Gasto registrado</DialogTitle>
              <DialogDescription>Escribe este folio en el ticket.</DialogDescription>
            </DialogHeader>
            <div className="flex flex-col items-center gap-2 py-4">
              <p className="font-mono text-6xl font-semibold tracking-tight" aria-label="Folio">
                {saved.referenceNumber}
              </p>
              <p className="text-sm text-muted-foreground">
                {`${saved.site.name} · ${formatCents(saved.amountCents)}`}
              </p>
              {saved.isLate ? (
                <p className="text-center text-sm text-muted-foreground">
                  Se registró después del corte del viernes: va en la semana siguiente.
                </p>
              ) : null}
            </div>
            <DialogFooter showCloseButton={false}>
              <Button variant="outline" onClick={reset}>
                Registrar otro
              </Button>
              <Button onClick={close}>Listo</Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Registrar gasto</DialogTitle>
              <DialogDescription>
                Al guardar recibe un folio para escribirlo en el ticket.
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-col gap-4">
              <Field>
                <FieldLabel>Obra</FieldLabel>
                <Select
                  items={(sites ?? []).map((site) => ({ value: site.id, label: site.name }))}
                  value={siteId || null}
                  onValueChange={(value) => setSiteId(String(value ?? ''))}
                >
                  <SelectTrigger aria-label="Obra">
                    <SelectValue placeholder="Elige una obra" />
                  </SelectTrigger>
                  <SelectContent>
                    {(sites ?? []).map((site) => (
                      <SelectItem key={site.id} value={site.id}>
                        {site.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>

              <div className="grid grid-cols-2 gap-4">
                <Field>
                  <FieldLabel>Categoría</FieldLabel>
                  <Select
                    items={options(CATEGORY_LABELS)}
                    value={category || null}
                    onValueChange={(value) => setCategory((value ?? '') as Category | '')}
                  >
                    <SelectTrigger aria-label="Categoría">
                      <SelectValue placeholder="Elige una" />
                    </SelectTrigger>
                    <SelectContent>
                      {options(CATEGORY_LABELS).map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field>
                  <FieldLabel htmlFor="expense-amount">Monto</FieldLabel>
                  <Input
                    id="expense-amount"
                    inputMode="decimal"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    placeholder="0.00"
                  />
                </Field>
              </div>

              <Field>
                <FieldLabel htmlFor="expense-paid-by">Quién pagó</FieldLabel>
                <Input
                  id="expense-paid-by"
                  value={paidBy}
                  onChange={(event) => setPaidBy(event.target.value)}
                  placeholder="Nombre"
                />
              </Field>

              <Field>
                <FieldLabel>Forma de pago</FieldLabel>
                <Select
                  items={options(PAYMENT_LABELS)}
                  value={paymentMethod || null}
                  onValueChange={(value) => setPaymentMethod((value ?? '') as PaymentMethod | '')}
                >
                  <SelectTrigger aria-label="Forma de pago">
                    <SelectValue placeholder="Elige una" />
                  </SelectTrigger>
                  <SelectContent>
                    {options(PAYMENT_LABELS).map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {paymentMethod ? (
                  <FieldDescription>{PAYMENT_HINTS[paymentMethod]}</FieldDescription>
                ) : null}
              </Field>

              <Field>
                <FieldLabel htmlFor="expense-description">Motivo</FieldLabel>
                <Textarea
                  id="expense-description"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="Para qué fue"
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
                {create.isPending ? 'Guardando…' : 'Guardar'}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
