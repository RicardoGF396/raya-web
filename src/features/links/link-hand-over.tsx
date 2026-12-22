import { Copy, WhatsappLogo } from '@phosphor-icons/react';
import {
  Button,
  DialogFooter,
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  toast,
} from 'rgf-ds';
import { captureUrl, whatsAppShareUrl } from './use-links';

/**
 * A link ready to send: the address to copy, and WhatsApp. Shared by a new link, a regenerated one
 * and one opened again from the list, so the three hand it over the same way.
 */
export function LinkHandOver({
  holderName,
  token,
  onDone,
}: {
  holderName: string;
  token: string;
  onDone: () => void;
}) {
  const url = captureUrl(token);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Link copiado');
    } catch {
      toast.error('No se pudo copiar. Selecciona el link y cópialo a mano.');
    }
  };

  return (
    <>
      <InputGroup>
        <InputGroupInput
          readOnly
          value={url}
          aria-label="Link de captura"
          onFocus={(event) => event.target.select()}
        />
        <InputGroupAddon align="inline-end">
          <InputGroupButton onClick={() => void copy()} aria-label="Copiar link">
            <Copy aria-hidden />
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>

      {/* TODO(rgf-ds): DialogFooter lays its buttons out with `sm:flex-row` and no wrapping, and
          it sits in a grid whose items cannot shrink past their min-content, so a row of buttons
          that is too wide does not fold — it overflows the dialog and paints over the rounded
          corner, with nothing to say so. Wrapping should be the design system's default. */}
      <DialogFooter showCloseButton={false} className="flex-wrap">
        <Button
          variant="outline"
          render={
            <a href={whatsAppShareUrl(holderName, url)} target="_blank" rel="noreferrer noopener" />
          }
        >
          <WhatsappLogo aria-hidden />
          Enviar por WhatsApp
        </Button>
        {/* <Button onClick={() => void copy()}>
          <Copy aria-hidden />
          Copiar link
        </Button> */}
        <Button onClick={onDone}>
          Listo
        </Button>
      </DialogFooter>
    </>
  );
}
