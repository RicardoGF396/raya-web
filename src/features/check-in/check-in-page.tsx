import { useState } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { CheckCircle, LinkBreak, SignIn, SignOut, UserPlus } from '@phosphor-icons/react';
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  toast,
} from 'rgf-ds';
import { ApiError } from '@/lib/api-client';
import { formatClock, formatDate } from '@/lib/format';
import { AddPersonSheet } from './add-person-sheet';
import { SignSheet, type SignTarget } from './sign-sheet';
import { useCheckInToday, usePunch, type CheckInPerson } from './use-check-in';

/**
 * `/c/:token` (sprint 3B): what a foreman or supervisor opens on the phone. No password — the link
 * is the key — and nothing about wages or other sites. Built for a thumb in the sun: big rows, one
 * action per row, and the signature on a full screen.
 */
export function CheckInPage() {
  const { token = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const siteId = params.get('obra') ?? undefined;
  const today = useCheckInToday(token, siteId);
  const punch = usePunch(token);

  const [target, setTarget] = useState<SignTarget | null>(null);
  const [punchError, setPunchError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  if (today.isPending) {
    return (
      <Frame>
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-96 w-full" />
      </Frame>
    );
  }

  if (today.isError) {
    const error = today.error;
    const dead = error instanceof ApiError && (error.status === 401 || error.status === 403);
    return (
      <Frame>
        <Empty className="flex-1">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <LinkBreak aria-hidden />
            </EmptyMedia>
            <EmptyTitle>{dead ? 'Este link ya no funciona' : 'No pudimos cargar la lista'}</EmptyTitle>
            <EmptyDescription>
              {dead ? 'Pídele a Normis un link nuevo.' : error.message}
            </EmptyDescription>
          </EmptyHeader>
          {!dead ? (
            <Button className="h-12 px-6 text-base" onClick={() => void today.refetch()}>
              Reintentar
            </Button>
          ) : null}
        </Empty>
      </Frame>
    );
  }

  const data = today.data;
  const site = data.site;
  const inside = data.people.filter((person) => person.status === 'in').length;
  const out = data.people.filter((person) => person.status === 'out').length;

  const open = (person: Pick<CheckInPerson, 'payLineId' | 'workerName' | 'position' | 'status'>) => {
    if (person.status === 'out') return;
    setPunchError(null);
    setTarget({
      payLineId: person.payLineId,
      workerName: person.workerName,
      position: person.position,
      type: person.status === 'in' ? 'out' : 'in',
    });
  };

  const save = (signature: string) => {
    if (!target || !site) return;
    setPunchError(null);
    punch.mutate(
      { type: target.type, input: { siteId: site.id, payLineId: target.payLineId, signature } },
      {
        onSuccess: (result) => {
          setTarget(null);
          toast.success(
            target.type === 'in'
              ? `Entrada de ${result.person.workerName} a las ${formatClock(result.person.inAt!)}`
              : `Salida de ${result.person.workerName} a las ${formatClock(result.person.outAt!)}`,
            {
              description:
                target.type === 'out' && !result.recorded
                  ? 'Ese día ya tiene asistencia en otra obra. Normis lo revisa.'
                  : target.type === 'out' && result.dayValue === 0.5
                    ? 'Menos de 5 horas: cuenta como medio día.'
                    : undefined,
            },
          );
        },
        onError: (error) => {
          setPunchError(
            error instanceof ApiError && error.status === 0
              ? 'No hay conexión. Revisa la señal y vuelve a intentar; la firma sigue aquí.'
              : error.message,
          );
          if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
            // The link died while the page was open (Normis deactivated it): retrying cannot help.
            // Reloading the day turns the page into the dead-link screen.
            setTarget(null);
            void today.refetch();
          }
          // Somebody else may have signed for them meanwhile; the list should say so.
          if (error instanceof ApiError && error.status === 409) void today.refetch();
        },
      },
    );
  };

  return (
    <Frame>
      <header className="flex flex-col gap-3">
        <div className="flex flex-col gap-0.5">
          <span className="text-sm text-muted-foreground first-letter:uppercase">{formatDate(data.date)}</span>
          {data.sites.length > 1 ? (
            <Select
              items={data.sites.map((option) => ({ value: option.id, label: option.name }))}
              value={site?.id ?? null}
              onValueChange={(value) => value && setParams({ obra: String(value) }, { replace: true })}
            >
              <SelectTrigger aria-label="Obra" className="h-12 w-full text-lg font-semibold">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {data.sites.map((option) => (
                  <SelectItem key={option.id} value={option.id} className="py-3 text-base">
                    {option.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <h1 className="text-xl font-semibold">{site?.name ?? 'Sin obras'}</h1>
          )}
          <span className="text-sm text-muted-foreground">Captura: {data.holderName}</span>
        </div>
        {site ? (
          <div className="grid grid-cols-3 gap-2 text-center" aria-label="Resumen del día">
            <Count label="Sin registro" value={data.people.length - inside - out} />
            <Count label="Dentro" value={inside} />
            <Count label="Salieron" value={out} />
          </div>
        ) : null}
      </header>

      {!site ? (
        <Alert>
          <AlertDescription>Este link no tiene obras con captura en celular. Avísale a Normis.</AlertDescription>
        </Alert>
      ) : data.people.length === 0 ? (
        <Empty className="flex-1">
          <EmptyHeader>
            <EmptyTitle>No hay nadie en la lista de hoy</EmptyTitle>
            <EmptyDescription>Agrega a quien haya llegado a trabajar.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ItemGroup className="gap-2">
          {data.people.map((person) => (
            <Item
              key={person.payLineId}
              variant="outline"
              render={
                <button
                  type="button"
                  disabled={person.status === 'out'}
                  onClick={() => open(person)}
                  aria-label={`${person.workerName}: ${statusLabel(person)}`}
                />
              }
              className="min-h-16 w-full text-left disabled:opacity-60"
            >
              <ItemContent>
                <ItemTitle className="text-base">{person.workerName}</ItemTitle>
                <ItemDescription>
                  {person.position}
                  {person.addedOnSite ? ' · Agregado hoy' : ''}
                </ItemDescription>
              </ItemContent>
              <ItemActions>
                <StatusBadge person={person} />
              </ItemActions>
            </Item>
          ))}
        </ItemGroup>
      )}

      {site ? (
        <Button variant="outline" className="h-14 text-base" onClick={() => setAdding(true)}>
          <UserPlus aria-hidden />
          Agregar a alguien
        </Button>
      ) : null}

      <p className="pb-4 text-center text-xs text-muted-foreground">
        La firma se guarda solo para registrar la asistencia en la obra. No se guardan fotos.
      </p>

      <SignSheet
        target={target}
        saving={punch.isPending}
        error={punchError}
        onSave={save}
        onClose={() => {
          setTarget(null);
          setPunchError(null);
        }}
      />

      <AddPersonSheet
        token={token}
        open={adding}
        onOpenChange={setAdding}
        onPick={(hit) => {
          setAdding(false);
          // Already on the list: their row decides whether this is an entry or an exit.
          const listed = data.people.find((person) => person.payLineId === hit.payLineId);
          open(listed ?? { ...hit, status: 'none' });
        }}
      />
    </Frame>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-background">
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 p-4 pt-[max(1rem,env(safe-area-inset-top))]">
        {children}
      </main>
    </div>
  );
}

function Count({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-border px-2 py-2">
      <div className="text-xl font-semibold tabular-nums">{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  );
}

function statusLabel(person: CheckInPerson): string {
  if (person.status === 'out') return `salió a las ${formatClock(person.outAt!)}`;
  if (person.status === 'in') return `dentro desde las ${formatClock(person.inAt!)}, toca para firmar su salida`;
  return 'sin registro, toca para firmar su entrada';
}

function StatusBadge({ person }: { person: CheckInPerson }) {
  if (person.status === 'out') {
    return (
      <Badge variant="secondary" className="gap-1 text-sm">
        <CheckCircle aria-hidden weight="fill" />
        Salió {formatClock(person.outAt!)}
      </Badge>
    );
  }
  if (person.status === 'in') {
    return (
      <Badge className="gap-1 text-sm">
        <SignOut aria-hidden />
        Dentro {formatClock(person.inAt!)}
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="gap-1 text-sm">
      <SignIn aria-hidden />
      Entrada
    </Badge>
  );
}
