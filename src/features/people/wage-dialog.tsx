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
import { t } from '@/i18n';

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
      setFieldError(t('wage.amountRequired'));
      return;
    }
    if (amountCents <= 0) {
      setFieldError(t('wage.amountPositive'));
      return;
    }
    if (authorizedBy.trim() === '') {
      setFieldError(t('wage.authorizedByRequired'));
      return;
    }
    if (effectiveWeekStart === '') {
      setFieldError(t('wage.weekRequired'));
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
        ? t('errors.generic')
        : null;

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('wage.title')}</DialogTitle>
          <DialogDescription>{t('wage.description')}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <Field>
            <FieldLabel htmlFor="wage-amount">{t('wage.amount')}</FieldLabel>
            <Input
              id="wage-amount"
              inputMode="decimal"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder={t('wage.amountPlaceholder')}
            />
            {currentWageCents !== null ? (
              <FieldDescription>
                {t('wage.current', { amount: formatCents(currentWageCents) })}
              </FieldDescription>
            ) : null}
          </Field>

          <Field>
            <FieldLabel htmlFor="wage-week">{t('wage.effectiveWeek')}</FieldLabel>
            <Input
              id="wage-week"
              type="date"
              value={effectiveWeekStart}
              onChange={(event) => setEffectiveWeekStart(event.target.value)}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="wage-authorized-by">{t('wage.authorizedBy')}</FieldLabel>
            <Input
              id="wage-authorized-by"
              value={authorizedBy}
              onChange={(event) => setAuthorizedBy(event.target.value)}
              placeholder={t('wage.authorizedByPlaceholder')}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="wage-reason">{t('wage.reason')}</FieldLabel>
            <Textarea
              id="wage-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder={t('wage.reasonPlaceholder')}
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
          <Button variant="outline" onClick={close} disabled={authorize.isPending}>
            {t('catalog.cancel')}
          </Button>
          <Button onClick={submit} disabled={authorize.isPending}>
            {authorize.isPending ? t('wage.submitting') : t('wage.submit')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
