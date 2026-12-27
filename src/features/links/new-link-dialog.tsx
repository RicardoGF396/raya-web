import { useMemo, useState } from 'react';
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
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  Label,
  RadioGroup,
  RadioGroupItem,
} from 'rgf-ds';
import { useSites, useSupervisors } from '@/features/catalog/use-catalog';
import { useWorkerList } from '@/features/catalog/use-worker-list';
import { fold } from '@/lib/fold';
import { useDebounced } from '@/lib/use-debounced';
import { LinkHandOver } from './link-hand-over';
import { PersonPicker, type PersonOption } from './person-picker';
import { SitePicker } from './site-picker';
import { useAccessLinks, useCreateAccessLink, type CreatedAccessLink } from './use-links';

interface NewLinkDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type Role = 'foreman' | 'supervisor';

const HAS_LINK = 'Ya tiene link';

/**
 * Creating a link, then handing it over: the second step offers the two ways Normis sends it. The
 * link stays in the list, where it can be shown again.
 *
 * A link is for someone from the catalogs, never a typed name: an encargado cobra raya, so he is
 * picked from the workers of his obra; a residente, from Residentes. The obras the link opens are
 * theirs and follow them (a move, a new obra assigned), so they are shown here, not chosen.
 */
export function NewLinkDialog({ open, onOpenChange }: NewLinkDialogProps) {
  const create = useCreateAccessLink();
  const { data: sites } = useSites();
  const phoneSites = useMemo(
    () =>
      (sites ?? [])
        .filter((site) => site.signatureCapture)
        .sort((a, b) => a.name.localeCompare(b.name, 'es')),
    [sites],
  );

  const { data: links } = useAccessLinks();
  const active = useMemo(() => (links ?? []).filter((link) => link.active), [links]);
  // Who already captures each obra, so a second link for the same obra is a choice, not a slip.
  const holdersBySite = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const link of active)
      for (const site of link.sites) map.set(site.id, [...(map.get(site.id) ?? []), link.holderName]);
    return map;
  }, [active]);
  // A person has one active link at most: a lost one is regenerated from the list.
  const linked = useMemo(() => new Set(active.map((link) => link.holderId)), [active]);

  const [role, setRole] = useState<Role>('foreman');
  const [siteId, setSiteId] = useState<string | null>(null);
  const [workerId, setWorkerId] = useState<string | null>(null);
  const [workerName, setWorkerName] = useState<string | undefined>();
  const [supervisorId, setSupervisorId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedAccessLink | null>(null);

  // The encargado's candidates: the active workers of the chosen obra, searched on the server.
  const term = useDebounced(query.trim());
  const workers = useWorkerList({
    page: 1,
    pageSize: 50,
    q: term,
    status: 'active',
    siteId: siteId ?? undefined,
    missingWage: false,
  });
  const workerOptions: PersonOption[] = siteId
    ? (workers.data?.items ?? []).map((worker) => ({
        id: worker.id,
        name: worker.fullName,
        detail: worker.payLines.map((line) => line.position).join(', ') || undefined,
        unavailable: linked.has(worker.id) ? HAS_LINK : undefined,
      }))
    : [];

  const { data: supervisors } = useSupervisors();
  const supervisorSites = (id: string) =>
    phoneSites.filter((site) => site.supervisor?.id === id).map((site) => site.name);
  const supervisorOptions: PersonOption[] = (supervisors ?? [])
    .filter((supervisor) => fold(supervisor.name).includes(fold(query.trim())))
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))
    .map((supervisor) => {
      const own = supervisorSites(supervisor.id);
      return {
        id: supervisor.id,
        name: supervisor.name,
        detail: own.length > 0 ? own.join(', ') : 'Sin obras con captura en celular',
        unavailable: linked.has(supervisor.id) ? HAS_LINK : undefined,
      };
    });
  const residenteSites = supervisorId ? supervisorSites(supervisorId) : [];

  const close = () => {
    setRole('foreman');
    setSiteId(null);
    setWorkerId(null);
    setWorkerName(undefined);
    setSupervisorId(null);
    setQuery('');
    setFieldError(null);
    setCreated(null);
    create.reset();
    onOpenChange(false);
  };

  const submit = () => {
    if (role === 'foreman') {
      if (!siteId) return setFieldError('Elige la obra.');
      if (!workerId) return setFieldError('Elige al encargado.');
      setFieldError(null);
      create.mutate({ role, workerId }, { onSuccess: setCreated });
      return;
    }
    if (!supervisorId) return setFieldError('Elige al residente.');
    if (residenteSites.length === 0)
      return setFieldError('Ese residente no tiene obras con captura en celular.');
    setFieldError(null);
    create.mutate({ role, supervisorId }, { onSuccess: setCreated });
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
                <FieldLabel>¿Para quién es?</FieldLabel>
                <RadioGroup
                  value={role}
                  onValueChange={(value) => {
                    setRole(value as Role);
                    setQuery('');
                    setFieldError(null);
                  }}
                  className="flex gap-6"
                >
                  <Label className="flex items-center gap-2 font-normal">
                    <RadioGroupItem value="foreman" /> Encargado de una obra
                  </Label>
                  <Label className="flex items-center gap-2 font-normal">
                    <RadioGroupItem value="supervisor" /> Residente
                  </Label>
                </RadioGroup>
              </Field>

              {phoneSites.length === 0 ? (
                <Alert>
                  <AlertDescription>
                    Ninguna obra tiene la captura en celular activa. Actívala en Obras, en el menú de
                    cada obra.
                  </AlertDescription>
                </Alert>
              ) : role === 'foreman' ? (
                <>
                  <Field>
                    <FieldLabel htmlFor="link-site">Obra</FieldLabel>
                    <SitePicker
                      id="link-site"
                      sites={phoneSites}
                      multiple={false}
                      value={siteId ? [siteId] : []}
                      onChange={([next]) => {
                        setSiteId(next ?? null);
                        setWorkerId(null);
                        setWorkerName(undefined);
                      }}
                      holders={holdersBySite}
                      invalid={fieldError !== null && !siteId}
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="link-worker">Encargado</FieldLabel>
                    <PersonPicker
                      id="link-worker"
                      label="Trabajadores de la obra"
                      placeholder={siteId ? 'Elige al encargado' : 'Primero elige la obra'}
                      searchPlaceholder="Busca por nombre…"
                      emptyText="Nadie de esta obra coincide."
                      options={workerOptions}
                      value={workerId}
                      chosenName={workerName}
                      onChange={(id) => {
                        setWorkerId(id);
                        setWorkerName(workerOptions.find((option) => option.id === id)?.name);
                      }}
                      query={query}
                      onQueryChange={setQuery}
                      loading={workers.isFetching}
                      disabled={!siteId}
                      invalid={fieldError !== null && !!siteId && !workerId}
                    />
                    <FieldDescription>
                      Cobra raya en la obra: se elige de sus trabajadores. Si lo mueves de obra, su
                      link lo sigue.
                    </FieldDescription>
                  </Field>
                </>
              ) : (
                <Field>
                  <FieldLabel htmlFor="link-supervisor">Residente</FieldLabel>
                  <PersonPicker
                    id="link-supervisor"
                    label="Residentes"
                    placeholder="Elige al residente"
                    searchPlaceholder="Busca por nombre…"
                    emptyText="Ningún residente coincide."
                    options={supervisorOptions}
                    value={supervisorId}
                    onChange={setSupervisorId}
                    query={query}
                    onQueryChange={setQuery}
                    invalid={fieldError !== null && !supervisorId}
                  />
                  <FieldDescription>
                    {supervisorId
                      ? residenteSites.length > 0
                        ? `Abre ${residenteSites.join(', ')}. Si le asignas otra obra con captura, se agrega sola.`
                        : 'Ninguna de sus obras tiene captura en celular. Actívala en Obras.'
                      : 'Abre todas sus obras con captura en celular, y las que se le asignen después.'}
                  </FieldDescription>
                </Field>
              )}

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
