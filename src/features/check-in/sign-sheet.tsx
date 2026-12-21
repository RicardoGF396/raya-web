import { useRef, useState } from 'react';
import { ArrowClockwise, Eraser } from '@phosphor-icons/react';
import { Alert, AlertDescription, Button, Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, Spinner } from 'rgf-ds';
import { SignatureCanvas, type SignatureCanvasHandle } from './signature-canvas';
import type { PunchType } from './use-check-in';

export interface SignTarget {
  payLineId: string;
  workerName: string;
  position: string;
  type: PunchType;
}

interface SignSheetProps {
  target: SignTarget | null;
  saving: boolean;
  /// The message of the last failed attempt; the signature stays on the canvas to retry.
  error: string | null;
  onSave: (signature: string) => void;
  onClose: () => void;
}

/**
 * Full screen, one person, one signature: big targets for a thumb on a building site. A failed
 * send keeps the strokes, so retrying does not mean signing again.
 */
export function SignSheet({ target, saving, error, onSave, onClose }: SignSheetProps) {
  const canvas = useRef<SignatureCanvasHandle>(null);
  const [empty, setEmpty] = useState(true);
  const [tooLarge, setTooLarge] = useState(false);

  const save = async () => {
    const png = (await canvas.current?.toPng()) ?? null;
    if (!png) {
      setTooLarge(!(canvas.current?.isEmpty() ?? true));
      return;
    }
    setTooLarge(false);
    onSave(png);
  };

  return (
    <Sheet open={target !== null} onOpenChange={(open) => !open && !saving && onClose()}>
      <SheetContent
        side="bottom"
        // TODO(rgf-ds): DS-11 — SheetContent sets data-[side=bottom]:h-auto, which beats a plain
        // h-* in className, so the height has to be given with the same prefix.
        className="flex flex-col gap-0 p-0 pb-[env(safe-area-inset-bottom)] data-[side=bottom]:h-dvh"
      >
        {target ? (
          <>
            <SheetHeader className="border-b border-border p-4 pr-12">
              <SheetTitle className="text-lg">
                {target.type === 'in' ? 'Firma de entrada' : 'Firma de salida'}
              </SheetTitle>
              <SheetDescription className="text-base text-foreground">
                {target.workerName} <span className="text-muted-foreground">· {target.position}</span>
              </SheetDescription>
            </SheetHeader>

            <div className="flex min-h-0 flex-1 flex-col gap-3 p-4">
              <div className="relative min-h-0 flex-1 rounded-xl border-2 border-dashed border-border">
                <SignatureCanvas
                  ref={canvas}
                  onChange={(isEmpty) => {
                    setEmpty(isEmpty);
                    setTooLarge(false);
                  }}
                />
                {empty ? (
                  <span className="pointer-events-none absolute inset-x-0 bottom-6 text-center text-sm text-muted-foreground">
                    Firma aquí con el dedo
                  </span>
                ) : null}
              </div>

              {tooLarge ? (
                <Alert variant="destructive">
                  <AlertDescription>La firma quedó muy pesada. Bórrala y firma más sencillo.</AlertDescription>
                </Alert>
              ) : null}
              {error ? (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              ) : null}

              <div className="grid grid-cols-[auto_1fr] gap-3">
                <Button
                  type="button"
                  variant="outline"
                  className="h-14 px-5 text-base"
                  disabled={saving || empty}
                  onClick={() => canvas.current?.clear()}
                >
                  <Eraser aria-hidden />
                  Borrar
                </Button>
                <Button type="button" className="h-14 text-base" disabled={saving || empty} onClick={() => void save()}>
                  {saving ? <Spinner /> : error ? <ArrowClockwise aria-hidden /> : null}
                  {saving ? 'Guardando…' : error ? 'Reintentar' : 'Guardar firma'}
                </Button>
              </div>
            </div>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
