import type { FormEvent, KeyboardEvent, ReactNode } from 'react';
import { ArrowLeft } from '@phosphor-icons/react';
import { Button } from 'rgf-ds';

interface DrawerFormProps {
  /// Where the back arrow returns to: the person's name, so it is clear whose ficha this is.
  backLabel: string;
  title: string;
  description: ReactNode;
  submitLabel: string;
  submittingLabel: string;
  submitting: boolean;
  onBack: () => void;
  onSubmit: () => void;
  children: ReactNode;
}

/**
 * A form that takes the place of the ficha inside the person's drawer, instead of a dialog over it:
 * one layer, the same width, and the person it is about always in view. Escape and Cancelar go back
 * to the ficha; they never close the drawer.
 */
export function DrawerForm({
  backLabel,
  title,
  description,
  submitLabel,
  submittingLabel,
  submitting,
  onBack,
  onSubmit,
  children,
}: DrawerFormProps) {
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit();
  };

  // The drawer closes on Escape. Inside a form Escape means "back to the ficha", so it is handled
  // here and kept from reaching the drawer. A popover opened from the form (the week picker, a
  // select) is portalled out of it, but React still bubbles its keys up here: those are left alone,
  // so Escape there only closes the popover.
  const onKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    if (event.key !== 'Escape' || !event.currentTarget.contains(event.target as Node)) return;
    event.preventDefault();
    event.stopPropagation();
    if (!submitting) onBack();
  };

  return (
    <form
      noValidate
      onSubmit={submit}
      onKeyDown={onKeyDown}
      aria-label={title}
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="flex flex-col gap-3 px-4 pt-3 pr-14">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="-ml-2 w-fit text-muted-foreground"
          onClick={onBack}
          disabled={submitting}
        >
          <ArrowLeft aria-hidden />
          {backLabel}
        </Button>
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-medium tracking-tight">{title}</h2>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-5">{children}</div>

      <div className="flex items-center justify-end gap-2 border-t px-4 py-3">
        <Button type="button" variant="outline" onClick={onBack} disabled={submitting}>
          Cancelar
        </Button>
        <Button type="submit" disabled={submitting}>
          {submitting ? submittingLabel : submitLabel}
        </Button>
      </div>
    </form>
  );
}
