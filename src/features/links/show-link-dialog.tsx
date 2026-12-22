import { useState } from 'react';
import { ArrowsClockwise } from '@phosphor-icons/react';
import {
  Alert,
  AlertDescription,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Skeleton,
  toast,
} from 'rgf-ds';
import { LinkHandOver } from './link-hand-over';
import {
  useAccessLinkToken,
  useRegenerateAccessLink,
  type AccessLink,
  type CreatedAccessLink,
} from './use-links';

/**
 * An existing link, opened again from the list. A link stored encrypted is shown as it is; one
 * made before that can only be regenerated. Regenerating is also offered on its own, to cut off an
 * address that reached the wrong person.
 */
export function ShowLinkDialog({
  link,
  regenerate: startRegenerating = false,
  onClose,
}: {
  link: AccessLink | null;
  /// Open straight on the "regenerate" step.
  regenerate?: boolean;
  onClose: () => void;
}) {
  return (
    <Dialog open={link !== null} onOpenChange={(open) => !open && onClose()}>
      {/* Wide like NewLinkDialog, and for the same reason: this one also hands the link over, and
          a capture address plus the three buttons that send it do not fit in the dialog's default
          `sm:max-w-sm`. They did not wrap, either — a grid item cannot shrink past its min-content,
          so the footer kept its width and spilled out over the rounded corner instead. */}
      <DialogContent className="sm:max-w-lg">
        {link && (
          // Keyed so a different link, or another opening, starts from its first step.
          <LinkSteps
            key={`${link.id}:${startRegenerating}`}
            link={link}
            regenerating={startRegenerating}
            onClose={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function LinkSteps({
  link,
  regenerating: startRegenerating,
  onClose,
}: {
  link: AccessLink;
  regenerating: boolean;
  onClose: () => void;
}) {
  const [regenerating, setRegenerating] = useState(startRegenerating || !link.viewable);
  const [regenerated, setRegenerated] = useState<CreatedAccessLink | null>(null);
  const token = useAccessLinkToken(regenerating || regenerated ? null : link.id);
  const regenerate = useRegenerateAccessLink();

  if (regenerated) {
    return (
      <>
        <DialogHeader>
          <DialogTitle>Link nuevo de {link.holderName}</DialogTitle>
          <DialogDescription>El anterior ya no funciona. Envíale este.</DialogDescription>
        </DialogHeader>
        <LinkHandOver holderName={link.holderName} token={regenerated.token} onDone={onClose} />
      </>
    );
  }

  if (regenerating) {
    return (
      <>
        <DialogHeader>
          <DialogTitle>Regenerar el link de {link.holderName}</DialogTitle>
          <DialogDescription>
            {link.viewable
              ? 'Se crea una dirección nueva para las mismas obras.'
              : 'Este link se creó antes de que se pudieran volver a ver. Para verlo, se crea una dirección nueva para las mismas obras.'}
          </DialogDescription>
        </DialogHeader>
        <Alert>
          <AlertDescription>
            La dirección anterior deja de funcionar de inmediato: habrá que enviarle el link nuevo.
          </AlertDescription>
        </Alert>
        <DialogFooter>
          <Button
            disabled={regenerate.isPending}
            onClick={() =>
              regenerate.mutate(link.id, {
                onSuccess: setRegenerated,
                onError: (error) => toast.error(error.message),
              })
            }
          >
            <ArrowsClockwise aria-hidden />
            {regenerate.isPending ? 'Regenerando…' : 'Regenerar link'}
          </Button>
        </DialogFooter>
      </>
    );
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Link de {link.holderName}</DialogTitle>
        <DialogDescription>{link.sites.map((site) => site.name).join(', ')}</DialogDescription>
      </DialogHeader>
      {token.isPending ? (
        <Skeleton className="h-9 w-full" aria-label="Cargando el link" />
      ) : token.isError ? (
        <Alert variant="destructive">
          <AlertDescription>{token.error.message}</AlertDescription>
        </Alert>
      ) : (
        <LinkHandOver holderName={link.holderName} token={token.data.token} onDone={onClose} />
      )}
      {!token.isPending && (
        <button
          type="button"
          className="justify-self-start self-start text-sm text-muted-foreground underline decoration-muted-foreground/40 underline-offset-4 hover:text-foreground"
          onClick={() => setRegenerating(true)}
        >
          ¿Se envió a quien no era? Regenera el link
        </button>
      )}
    </>
  );
}
