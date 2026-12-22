import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  Badge,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  Spinner,
} from 'rgf-ds';
import { MIN_SEARCH_LENGTH, useWorkerSearch, type SearchHit } from './use-people';
import { formatCents } from '@/lib/format';
import { EntityAvatar } from '@/components/entity-avatar';

interface SearchPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Finding a person is the first thing anybody does, so it is a panel over whatever is on screen
 * rather than a place to navigate to: the week's screen stays behind it, and closing returns you
 * to the row you were on.
 */
export function SearchPalette({ open, onOpenChange }: SearchPaletteProps) {
  const [term, setTerm] = useState('');
  const navigate = useNavigate();
  const { data, isFetching, isError, error } = useWorkerSearch(term);

  // A stale term behind a closed panel would show last week's answer when it opens again.
  useEffect(() => {
    if (!open) setTerm('');
  }, [open]);

  const trimmed = term.trim();
  const hits = data ?? [];

  const openWorker = (id: string) => {
    onOpenChange(false);
    void navigate(`/personas/${id}`);
  };

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Buscar a una persona"
      description="Busca por nombre o apodo. Las flechas recorren los resultados y Enter abre la ficha."
      className="max-w-2xl"
      // The API matches by trigram, so "juan per" finds "Juan Pérez". Letting the list filter
      // again on the client would throw away exactly the matches that search exists to find.
      commandProps={{ shouldFilter: false }}
    >
      <CommandInput
        value={term}
        onValueChange={setTerm}
        placeholder="Nombre del trabajador…"
        autoFocus
      />
      <CommandList className="max-h-[22rem]">
        {isFetching ? (
          <div className="flex items-center gap-2 px-4 py-6 text-sm text-muted-foreground">
            <Spinner className="size-4" aria-hidden />
            Buscando…
          </div>
        ) : null}

        {isError ? (
          <div role="alert" className="px-4 py-6 text-sm text-destructive">
            {error instanceof Error ? error.message : 'Ocurrió un error. Intenta de nuevo.'}
          </div>
        ) : null}

        {!isFetching && !isError && trimmed.length > 0 && trimmed.length < MIN_SEARCH_LENGTH ? (
          <div className="px-4 py-6 text-sm text-muted-foreground">
            Escribe al menos dos letras. No hacen falta acentos.
          </div>
        ) : null}

        {!isFetching && !isError && trimmed.length >= MIN_SEARCH_LENGTH && hits.length === 0 ? (
          <CommandEmpty>Nadie coincide con esa búsqueda.</CommandEmpty>
        ) : null}

        {hits.length > 0 ? (
          <CommandGroup heading={hits.length === 1 ? '1 persona' : `${hits.length} personas`}>
            {hits.map((hit) => (
              <WorkerHit key={hit.id} hit={hit} onSelect={() => openWorker(hit.id)} />
            ))}
          </CommandGroup>
        ) : null}
      </CommandList>
    </CommandDialog>
  );
}

function WorkerHit({ hit, onSelect }: { hit: SearchHit; onSelect: () => void }) {
  // Most people hold one pay line; the few with two are paid for both (BR-04), so both show.
  const lines = hit.payLines;

  return (
    <CommandItem value={hit.id} onSelect={onSelect} className="items-start gap-3 py-2">
      <EntityAvatar seed={hit.id} kind="person" size="sm" className="shrink-0" />
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="flex items-center gap-2">
          {hit.fullName}
          {hit.alias ? (
            <span className="text-xs font-normal text-muted-foreground">({hit.alias})</span>
          ) : null}
          {!hit.active ? <Badge variant="secondary">Dado de baja</Badge> : null}
        </span>
        {lines.length === 0 ? (
          <span className="text-xs text-muted-foreground">Sin obra</span>
        ) : (
          lines.map((line) => (
            <span key={line.id} className="truncate text-xs text-muted-foreground">
              {line.position} · {line.siteName ?? 'Sin obra'} ·{' '}
              {line.supervisorName ?? 'Sin residente'} ·{' '}
              {line.weeklyWageCents === null ? 'Sin sueldo' : formatCents(line.weeklyWageCents)}
            </span>
          ))
        )}
      </div>
    </CommandItem>
  );
}
