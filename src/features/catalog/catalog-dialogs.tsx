import { useState } from 'react';
import { useNavigate } from 'react-router';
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
} from 'rgf-ds';
import {
  useCreateSite,
  useCreateSupervisor,
  useCreateWorker,
  useSites,
  useSupervisors,
  type CreateWorkerResult,
} from './use-catalog';
import { ApiError } from '@/lib/api-client';

interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function useRequestError(error: unknown): string | null {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return 'Ocurrió un error. Intenta de nuevo.';
  return null;
}

export function NewSupervisorDialog({ open, onOpenChange }: DialogProps) {
  const create = useCreateSupervisor();
  const [name, setName] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const requestError = useRequestError(create.error);

  const close = () => {
    setName('');
    setFieldError(null);
    create.reset();
    onOpenChange(false);
  };

  const submit = () => {
    if (name.trim() === '') {
      setFieldError('Escribe un nombre.');
      return;
    }
    setFieldError(null);
    create.mutate({ name: name.trim() }, { onSuccess: close });
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nuevo residente</DialogTitle>
        </DialogHeader>

        <Field>
          <FieldLabel htmlFor="supervisor-name">Nombre del residente</FieldLabel>
          <Input
            id="supervisor-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoFocus
          />
          {fieldError ? <FieldError>{fieldError}</FieldError> : null}
          {requestError ? (
            <p className="text-sm text-destructive" role="alert">
              {requestError}
            </p>
          ) : null}
        </Field>

        <DialogFooter showCloseButton={false}>
          <Button variant="outline" onClick={close} disabled={create.isPending}>Cancelar</Button>
          <Button onClick={submit} disabled={create.isPending}>
            {create.isPending ? 'Guardando…' : 'Dar de alta'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function NewSiteDialog({ open, onOpenChange }: DialogProps) {
  const create = useCreateSite();
  const { data: supervisors } = useSupervisors();
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [supervisorId, setSupervisorId] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const requestError = useRequestError(create.error);

  const close = () => {
    setName('');
    setAddress('');
    setSupervisorId('');
    setFieldError(null);
    create.reset();
    onOpenChange(false);
  };

  const submit = () => {
    if (name.trim() === '') {
      setFieldError('Escribe un nombre.');
      return;
    }
    setFieldError(null);
    create.mutate(
      {
        name: name.trim(),
        address: address.trim() === '' ? null : address.trim(),
        supervisorId: supervisorId === '' ? null : supervisorId,
      },
      { onSuccess: close },
    );
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nueva obra</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <Field>
            <FieldLabel htmlFor="site-name">Nombre de la obra</FieldLabel>
            <Input
              id="site-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              autoFocus
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="site-address">Dirección</FieldLabel>
            <Input
              id="site-address"
              value={address}
              onChange={(event) => setAddress(event.target.value)}
            />
          </Field>

          <Field>
            <FieldLabel>Residente</FieldLabel>
            <Select
              items={(supervisors ?? []).map((supervisor) => ({ value: supervisor.id, label: supervisor.name }))}
              value={supervisorId || null}
              onValueChange={(value) => setSupervisorId(String(value ?? ''))}
            >
              <SelectTrigger>
                <SelectValue placeholder="Sin residente" />
              </SelectTrigger>
              <SelectContent>
                {(supervisors ?? []).map((supervisor) => (
                  <SelectItem key={supervisor.id} value={supervisor.id}>
                    {supervisor.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          {fieldError ? <FieldError>{fieldError}</FieldError> : null}
          {requestError ? (
            <p className="text-sm text-destructive" role="alert">
              {requestError}
            </p>
          ) : null}
        </div>

        <DialogFooter showCloseButton={false}>
          <Button variant="outline" onClick={close} disabled={create.isPending}>Cancelar</Button>
          <Button onClick={submit} disabled={create.isPending}>
            {create.isPending ? 'Guardando…' : 'Dar de alta'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Creating a worker. When the name is close to somebody already on file the API hands back the
 * candidates instead of creating anybody, and this shows them: on a construction site two people
 * really can share a name, so it is a question rather than a refusal.
 */
export function NewWorkerDialog({ open, onOpenChange }: DialogProps) {
  const create = useCreateWorker();
  const { data: sites } = useSites();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [alias, setAlias] = useState('');
  const [position, setPosition] = useState('');
  const [siteId, setSiteId] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [similar, setSimilar] = useState<CreateWorkerResult['similar']>([]);
  const requestError = useRequestError(create.error);

  const close = () => {
    setFullName('');
    setAlias('');
    setPosition('');
    setSiteId('');
    setFieldError(null);
    setSimilar([]);
    create.reset();
    onOpenChange(false);
  };

  const send = (ignoreSimilar: boolean) => {
    if (fullName.trim() === '') {
      setFieldError('Escribe un nombre.');
      return;
    }
    if (position.trim() === '') {
      setFieldError('Escribe el puesto.');
      return;
    }
    setFieldError(null);

    create.mutate(
      {
        fullName: fullName.trim(),
        alias: alias.trim() === '' ? null : alias.trim(),
        position: position.trim(),
        siteId: siteId === '' ? null : siteId,
        ...(ignoreSimilar ? { ignoreSimilar: true } : {}),
      },
      {
        onSuccess: (result) => {
          if (result.worker) {
            close();
            void navigate(`/personas/${result.worker.id}`);
            return;
          }
          setSimilar(result.similar);
        },
      },
    );
  };

  if (similar.length > 0) {
    return (
      <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>¿Es alguien que ya está dado de alta?</DialogTitle>
            <DialogDescription>Hay nombres muy parecidos. Revisa antes de crear a otra persona.</DialogDescription>
          </DialogHeader>

          <ul className="flex flex-col gap-1 text-sm">
            {similar.map((candidate) => (
              <li key={candidate.id}>
                <Button
                  variant="link"
                  className="h-auto p-0"
                  onClick={() => {
                    close();
                    void navigate(`/personas/${candidate.id}`);
                  }}
                >
                  {candidate.fullName}
                </Button>
              </li>
            ))}
          </ul>

          <DialogFooter showCloseButton={false}>
            <Button variant="outline" onClick={close}>Ya está, no la creo</Button>
            <Button onClick={() => send(true)} disabled={create.isPending}>
              {create.isPending ? 'Guardando…' : 'Es otra persona, darla de alta'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nuevo trabajador</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <Field>
            <FieldLabel htmlFor="worker-name">Nombre completo</FieldLabel>
            <Input
              id="worker-name"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              autoFocus
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="worker-alias">Apodo</FieldLabel>
            <Input
              id="worker-alias"
              value={alias}
              onChange={(event) => setAlias(event.target.value)}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="worker-position">Puesto</FieldLabel>
            <Input
              id="worker-position"
              value={position}
              onChange={(event) => setPosition(event.target.value)}
            />
          </Field>

          <Field>
            <FieldLabel>Obra</FieldLabel>
            <Select
              items={(sites ?? []).map((site) => ({ value: site.id, label: site.name }))}
              value={siteId || null}
              onValueChange={(value) => setSiteId(String(value ?? ''))}
            >
              <SelectTrigger>
                <SelectValue placeholder="Sin obra" />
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

          {fieldError ? <FieldError>{fieldError}</FieldError> : null}
          {requestError ? (
            <p className="text-sm text-destructive" role="alert">
              {requestError}
            </p>
          ) : null}
        </div>

        <DialogFooter showCloseButton={false}>
          <Button variant="outline" onClick={close} disabled={create.isPending}>Cancelar</Button>
          <Button onClick={() => send(false)} disabled={create.isPending}>
            {create.isPending ? 'Guardando…' : 'Dar de alta'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
