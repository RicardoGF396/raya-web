import { useState } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { CaretDown, CheckCircle, LinkBreak } from '@phosphor-icons/react';
import {
  Alert,
  AlertDescription,
  Button,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  toast,
} from 'rgf-ds';
import { cn } from '@/lib/cn';
import { ProgressRing } from '@/components/progress-ring';
import { RayaMark } from '@/components/raya-mark';
import { ApiError } from '@/lib/api-client';
import { formatClock, formatDate } from '@/lib/format';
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
            <EmptyTitle>
              {dead ? 'Este link ya no funciona' : 'No pudimos cargar la lista'}
            </EmptyTitle>
            <EmptyDescription>
              {dead ? 'Pídele al administrador un link nuevo.' : error.message}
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
  const out = data.people.filter((person) => person.status === 'out').length;

  const open = (
    person: Pick<CheckInPerson, 'payLineId' | 'workerName' | 'position' | 'status'>,
  ) => {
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

  // The day's work, split the way the list is read: who still owes a signature, and who is done.
  // Somebody inside is mid-day and the next thing they do is leave, so they sort first and carry
  // the emphasis; somebody with nothing yet is waiting to arrive.
  const pending = data.people.filter((person) => person.status !== 'out');
  const done = data.people.filter((person) => person.status === 'out');
  const ordered = [
    ...pending.filter((person) => person.status === 'in'),
    ...pending.filter((person) => person.status === 'none'),
  ];

  return (
    <Frame>
      <section className="flex flex-col gap-1 rounded-2xl bg-card p-3 ring-1 ring-border">
        <div className="flex items-center gap-2 px-2 pt-1 pb-2">
          <RayaMark size={22} />
          <span className="font-semibold">Raya</span>
          <span className="ml-auto text-sm text-muted-foreground first-letter:uppercase">
            {formatDate(data.date)}
          </span>
        </div>

        <header className="flex items-center gap-3 px-2 pb-2">
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            {data.sites.length > 1 ? (
              <Select
                items={data.sites.map((option) => ({ value: option.id, label: option.name }))}
                value={site?.id ?? null}
                onValueChange={(value) =>
                  value && setParams({ obra: String(value) }, { replace: true })
                }
              >
                <SelectTrigger aria-label="Obra" className="h-11 w-full text-lg font-semibold">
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
              <h1 className="truncate text-lg font-semibold">{site?.name ?? 'Sin obras'}</h1>
            )}
            <p className="text-sm text-muted-foreground">
              {site
                ? `${out} de ${data.people.length} ya salieron · Captura: ${data.holderName}`
                : `Captura: ${data.holderName}`}
            </p>
          </div>
          {site ? (
            <ProgressRing
              value={out}
              max={data.people.length}
              label={`${out} de ${data.people.length} ya salieron`}
            />
          ) : null}
        </header>

        {!site ? (
          <Alert>
            <AlertDescription>
              Este link no tiene obras con captura en celular. Avísale a Normis.
            </AlertDescription>
          </Alert>
        ) : data.people.length === 0 ? (
          <Empty className="py-10">
            <EmptyHeader>
              <EmptyTitle>No hay nadie en la lista de hoy</EmptyTitle>
              <EmptyDescription>Agrega a quien haya llegado a trabajar.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <>
            {ordered.map((person) => (
              <PendingRow key={person.payLineId} person={person} onOpen={() => open(person)} />
            ))}

            {done.length > 0 ? (
              <Collapsible defaultOpen>
                <div className="mt-1 border-t border-border pt-1">
                  {/* Base UI's Trigger already renders a button, and it carries `data-panel-open`
                      while the panel is open — which is what turns the caret over. */}
                  <CollapsibleTrigger className="group flex items-center gap-1.5 px-3 py-2.5 text-sm text-muted-foreground">
                    Ya salieron ({done.length})
                    <CaretDown
                      aria-hidden
                      className="size-4 transition-transform group-data-[panel-open]:rotate-180"
                    />
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    {done.map((person) => (
                      <DoneRow key={person.payLineId} person={person} />
                    ))}
                  </CollapsibleContent>
                </div>
              </Collapsible>
            ) : null}
          </>
        )}
      </section>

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

/**
 * Someone who still owes a signature.
 *
 * The whole row is the button, and the pill on the right is a `span` that only looks like one. A
 * real button inside a button is invalid, and the page is used with a thumb in the sun: the target
 * should be the row, not a pill at the end of it.
 */
function PendingRow({ person, onOpen }: { person: CheckInPerson; onOpen: () => void }) {
  const inside = person.status === 'in';

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${person.workerName}: ${statusLabel(person)}`}
      className={cn(
        'flex min-h-16 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors',
        // Inside means the day is already running, so the row is filled: it is the one that still
        // has something to happen today.
        inside ? 'bg-muted hover:bg-muted/80' : 'hover:bg-muted/50',
      )}
    >
      <span
        aria-hidden
        className={cn(
          'size-5 shrink-0 rounded-full border-2',
          inside ? 'border-primary' : 'border-dashed border-muted-foreground/40',
        )}
      />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-medium">{person.workerName}</span>
        <span className="truncate text-sm text-muted-foreground">
          {inside ? `Entró ${formatClock(person.inAt!)}` : person.position}
          {person.addedOnSite ? ' · Agregado hoy' : ''}
        </span>
      </span>
      <span
        aria-hidden
        className={cn(
          'shrink-0 rounded-full px-4 py-2 text-sm font-medium',
          inside ? 'bg-foreground text-background' : 'border border-border bg-card text-foreground',
        )}
      >
        {inside ? 'Salida' : 'Entrada'}
      </span>
    </button>
  );
}

/// Someone whose day is closed. There is no action: an exit cannot be taken back from the phone.
function DoneRow({ person }: { person: CheckInPerson }) {
  return (
    <div className="flex min-h-14 items-center gap-3 px-3 py-2.5">
      <CheckCircle aria-hidden weight="fill" className="size-5 shrink-0 text-success" />
      <span className="min-w-0 flex-1 truncate font-medium">{person.workerName}</span>
      {/* Worth keeping once the day is closed: it says this person was not on the official list,
          which is what Normis has to reconcile later. */}
      {person.addedOnSite ? (
        <span className="shrink-0 text-xs text-muted-foreground">Agregado hoy</span>
      ) : null}
      <span className="shrink-0 text-sm text-muted-foreground">
        Salió {formatClock(person.outAt!)}
      </span>
    </div>
  );
}

function statusLabel(person: CheckInPerson): string {
  if (person.status === 'out') return `salió a las ${formatClock(person.outAt!)}`;
  if (person.status === 'in')
    return `dentro desde las ${formatClock(person.inAt!)}, toca para firmar su salida`;
  return 'sin registro, toca para firmar su entrada';
}
