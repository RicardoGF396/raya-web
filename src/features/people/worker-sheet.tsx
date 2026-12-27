import { useState } from 'react';
import { X } from '@phosphor-icons/react';
import { Button, Sheet, SheetClose, SheetContent } from 'rgf-ds';
import { PageLoader } from '@/components/page-loader';
import { TransferForm } from './transfer-form';
import { useWorkerCard } from './use-people';
import { WageForm } from './wage-form';
import { WorkerCardContent, type FichaAction } from './worker-card-page';

/**
 * A person's ficha in a drawer over the table, so the list stays where it was: open one, close it,
 * open the next. The full page (/personas/:id) still exists for links and the search palette.
 */
export function WorkerSheet({
  workerId,
  onClose,
}: {
  /// The person shown; null closes the drawer.
  workerId: string | null;
  onClose: () => void;
}) {
  return (
    <Sheet open={workerId !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="right"
        // TODO(rgf-ds): DS-19 — Sheet caps a side sheet at sm:max-w-sm, too narrow for a ficha.
        // The `data-[side=right]:` prefix is not decoration: the design system writes its cap as
        // `.data-[side=right]:sm:max-w-sm[data-side=right]`, a class plus an attribute selector, so
        // a plain `sm:max-w-2xl` is a weaker selector and loses whatever the order — the sheet
        // stays narrow and nothing says so. Repeating the variant makes the two classes conflict,
        // and the design system's `cn` drops its own before any CSS is involved.
        className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-130"
        // The design system writes its close button's own className inside SheetContent, so there
        // is no way to dress it from here: over the ficha's coloured cover a plain ghost button
        // leaves the glyph sitting on the blue with nothing behind it. Ours replaces it.
        showCloseButton={false}
      >
        <SheetClose
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              // `bg-card`, not `bg-white`: in dark mode the card is dark, and a literal white pill
              // would glow. The opacity is deliberately high enough to carry the glyph on its own,
              // because `backdrop-blur` is the enhancement — where it is not supported the button
              // still has to be readable over the cover.
              className="absolute top-3 right-3 z-10 rounded-full bg-card/80 backdrop-blur-sm hover:bg-card"
            />
          }
        >
          <X aria-hidden />
          <span className="sr-only">Cerrar</span>
        </SheetClose>

        {/* Keyed by person, so opening someone else always starts on their ficha, not on a form
            left open for the previous one. */}
        {workerId ? <WorkerSheetBody key={workerId} workerId={workerId} /> : null}
      </SheetContent>
    </Sheet>
  );
}

function WorkerSheetBody({ workerId }: { workerId: string }) {
  const { data: worker, isPending, isError, error } = useWorkerCard(workerId);
  // The drawer shows the ficha or, in its place, one of its forms: one layer instead of a dialog
  // stacked over the drawer.
  const [action, setAction] = useState<FichaAction | null>(null);
  const backToFicha = () => setAction(null);

  const payLine = action && worker?.payLines.find((line) => line.id === action.payLineId);
  if (worker && payLine && action.kind === 'wage') {
    return (
      <WageForm
        workerId={worker.id}
        workerName={worker.fullName}
        payLineId={payLine.id}
        currentWageCents={payLine.wageHistory.find((wage) => wage.inForce)?.amountCents ?? null}
        onDone={backToFicha}
      />
    );
  }
  if (worker && payLine && action.kind === 'transfer') {
    return (
      <TransferForm
        workerId={worker.id}
        workerName={worker.fullName}
        payLineId={payLine.id}
        currentSiteId={payLine.currentSite?.id ?? null}
        onDone={backToFicha}
      />
    );
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4">
      {isPending ? (
        <PageLoader label="Buscando…" />
      ) : isError || !worker ? (
        <p className="text-sm text-destructive" role="alert">
          {error instanceof Error ? error.message : 'No encontramos a esa persona.'}
        </p>
      ) : (
        <WorkerCardContent worker={worker} compact onAction={setAction} />
      )}
    </div>
  );
}
