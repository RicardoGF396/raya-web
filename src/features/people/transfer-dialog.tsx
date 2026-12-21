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
import { ApiError } from '@/lib/api-client';
import { t } from '@/i18n';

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
  const [effectiveDate, setEffectiveDate] = useState(() => new Date().toISOString().slice(0, 10));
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
      setFieldError(t('transfer.siteRequired'));
      return;
    }
    if (effectiveDate === '') {
      setFieldError(t('transfer.dateRequired'));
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
        ? t('errors.generic')
        : null;

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('transfer.title')}</DialogTitle>
          <DialogDescription>
            {t('transfer.description', { name: workerName })}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <Field>
            <FieldLabel>{t('transfer.toSite')}</FieldLabel>
            <Select value={toSiteId} onValueChange={(value) => setToSiteId(String(value ?? ''))}>
              <SelectTrigger>
                <SelectValue placeholder={t('transfer.pickSite')} />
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
            <FieldLabel htmlFor="transfer-date">{t('transfer.effectiveDate')}</FieldLabel>
            <Input
              id="transfer-date"
              type="date"
              value={effectiveDate}
              onChange={(event) => setEffectiveDate(event.target.value)}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="transfer-reason">{t('transfer.reason')}</FieldLabel>
            <Textarea
              id="transfer-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder={t('transfer.reasonPlaceholder')}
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
          <Button variant="outline" onClick={close} disabled={transfer.isPending}>
            {t('catalog.cancel')}
          </Button>
          <Button onClick={submit} disabled={transfer.isPending}>
            {transfer.isPending ? t('transfer.submitting') : t('transfer.submit')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
