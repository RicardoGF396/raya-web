import { useState } from 'react';
import {
  Alert,
  AlertDescription,
  Button,
  Checkbox,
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
  Label,
  RadioGroup,
  RadioGroupItem,
} from 'rgf-ds';
import { useSites } from '@/features/catalog/use-catalog';
import { LinkHandOver } from './link-hand-over';
import { useCreateAccessLink, type CreatedAccessLink } from './use-links';

interface NewLinkDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type Role = 'foreman' | 'supervisor';

/**
 * Creating a link, then handing it over: the second step offers the two ways Normis sends it. The
 * link stays in the list, where it can be shown again.
 */
export function NewLinkDialog({ open, onOpenChange }: NewLinkDialogProps) {
  const create = useCreateAccessLink();
  const { data: sites } = useSites();
  const phoneSites = (sites ?? [])
    .filter((site) => site.signatureCapture)
    .sort((a, b) => a.name.localeCompare(b.name, 'es'));

  const [holderName, setHolderName] = useState('');
  const [role, setRole] = useState<Role>('foreman');
  const [siteIds, setSiteIds] = useState<string[]>([]);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedAccessLink | null>(null);

  const close = () => {
    setHolderName('');
    setRole('foreman');
    setSiteIds([]);
    setFieldError(null);
    setCreated(null);
    create.reset();
    onOpenChange(false);
  };

  const toggleSite = (id: string, checked: boolean) => {
    if (role === 'foreman') setSiteIds(checked ? [id] : []);
    else
      setSiteIds((current) =>
        checked ? [...current, id] : current.filter((other) => other !== id),
      );
  };

  const submit = () => {
    if (holderName.trim().length < 2)
      return setFieldError('Escribe el nombre de quien va a capturar.');
    if (siteIds.length === 0) return setFieldError('Elige la obra.');
    setFieldError(null);
    create.mutate({ holderName: holderName.trim(), role, siteIds }, { onSuccess: setCreated });
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DialogContent className="sm:max-w-lg">
        {created ? (
          <CreatedStep created={created} onDone={close} />
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Nuevo link de captura</DialogTitle>
              <DialogDescription>
                Abre la captura del día en el celular, sin contraseña. No muestra sueldos ni otras
                obras.
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-col gap-5">
              <Field>
                <FieldLabel htmlFor="link-holder">¿Quién va a capturar?</FieldLabel>
                <Input
                  id="link-holder"
                  value={holderName}
                  onChange={(event) => setHolderName(event.target.value)}
                  autoFocus
                />
              </Field>

              <Field>
                <FieldLabel>Es</FieldLabel>
                <RadioGroup
                  value={role}
                  onValueChange={(value) => {
                    setRole(value as Role);
                    setSiteIds((current) => (value === 'foreman' ? current.slice(0, 1) : current));
                  }}
                  className="flex gap-6"
                >
                  <Label className="flex items-center gap-2 font-normal">
                    <RadioGroupItem value="foreman" /> Encargado: una obra
                  </Label>
                  <Label className="flex items-center gap-2 font-normal">
                    <RadioGroupItem value="supervisor" /> Residente: sus obras
                  </Label>
                </RadioGroup>
              </Field>

              <Field>
                <FieldLabel>{role === 'foreman' ? 'Obra' : 'Obras'}</FieldLabel>
                {phoneSites.length === 0 ? (
                  <Alert>
                    <AlertDescription>
                      Ninguna obra tiene la captura en celular activa. Actívala en Obras, en el menú
                      de cada obra.
                    </AlertDescription>
                  </Alert>
                ) : (
                  <div className="flex max-h-56 flex-col gap-2 overflow-y-auto rounded-md border border-border p-3">
                    {phoneSites.map((site) => (
                      <Label key={site.id} className="flex items-center gap-2 font-normal">
                        <Checkbox
                          checked={siteIds.includes(site.id)}
                          onCheckedChange={(checked) => toggleSite(site.id, checked)}
                        />
                        {site.name}
                        {site.supervisor ? (
                          <span className="text-muted-foreground">· {site.supervisor.name}</span>
                        ) : null}
                      </Label>
                    ))}
                  </div>
                )}
              </Field>

              {fieldError ? <FieldError>{fieldError}</FieldError> : null}
              {create.error ? (
                <p className="text-sm text-destructive" role="alert">
                  {create.error.message}
                </p>
              ) : null}
            </div>

            <DialogFooter showCloseButton={false}>
              <Button variant="outline" onClick={close} disabled={create.isPending}>
                Cancelar
              </Button>
              <Button onClick={submit} disabled={create.isPending || phoneSites.length === 0}>
                {create.isPending ? 'Creando…' : 'Crear link'}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function CreatedStep({ created, onDone }: { created: CreatedAccessLink; onDone: () => void }) {
  return (
    <>
      <DialogHeader>
        <DialogTitle>Link de {created.link.holderName}</DialogTitle>
        <DialogDescription>
          Envíalo por WhatsApp o cópialo. Si hace falta, lo vuelves a ver desde Links.
        </DialogDescription>
      </DialogHeader>
      <LinkHandOver holderName={created.link.holderName} token={created.token} onDone={onDone} />
    </>
  );
}
