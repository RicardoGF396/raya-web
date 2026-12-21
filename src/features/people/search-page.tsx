import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Search, UserRound } from 'lucide-react';
import {
  Badge,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Input,
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
  Kbd,
  Spinner,
} from 'rgf-ds';
import { MIN_SEARCH_LENGTH, useWorkerSearch, type SearchHit } from './use-people';
import { formatCents } from '@/lib/format';

/**
 * Finding a person is the first thing anybody does, so the box is always on screen and `/` puts the
 * cursor in it from anywhere on the page.
 */
export function SearchPage() {
  const [term, setTerm] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const { data, isFetching, isError, error } = useWorkerSearch(term);

  useEffect(() => {
    const focusOnSlash = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;

      // Never steal the key from somebody typing a slash into a field.
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || target?.isContentEditable) return;

      event.preventDefault();
      inputRef.current?.focus();
      inputRef.current?.select();
    };

    window.addEventListener('keydown', focusOnSlash);
    return () => window.removeEventListener('keydown', focusOnSlash);
  }, []);

  const trimmed = term.trim();
  const tooShort = trimmed.length > 0 && trimmed.length < MIN_SEARCH_LENGTH;
  const hits = data ?? [];

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Buscar a una persona</h1>
        <p className="text-sm text-muted-foreground">Escribe al menos dos letras. No hacen falta acentos.</p>
      </header>

      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          ref={inputRef}
          type="search"
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          placeholder="Nombre del trabajador…"
          aria-label="Buscar a una persona"
          autoFocus
          className="pl-9"
        />
        {term === '' ? (
          <Kbd className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2">/</Kbd>
        ) : null}
      </div>

      {isFetching ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner className="size-4" aria-hidden />Buscando…</p>
      ) : null}

      {isError ? (
        <p className="text-sm text-destructive" role="alert">
          {error instanceof Error ? error.message : 'Ocurrió un error. Intenta de nuevo.'}
        </p>
      ) : null}

      {!isFetching && !isError && trimmed.length >= MIN_SEARCH_LENGTH && hits.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <UserRound aria-hidden />
            </EmptyMedia>
            <EmptyTitle>Nadie coincide con esa búsqueda.</EmptyTitle>
            <EmptyDescription>Escribe al menos dos letras. No hacen falta acentos.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : null}

      {hits.length > 0 ? (
        <>
          <p className="text-xs text-muted-foreground">
            {hits.length === 1
              ? '1 persona'
              : `${hits.length} personas`}
          </p>
          <ItemGroup className="gap-2">
            {hits.map((hit) => (
              <WorkerResult key={hit.id} hit={hit} />
            ))}
          </ItemGroup>
        </>
      ) : null}

      {tooShort ? <p className="text-sm text-muted-foreground">Escribe al menos dos letras. No hacen falta acentos.</p> : null}
    </div>
  );
}

function WorkerResult({ hit }: { hit: SearchHit }) {
  // Most people hold one pay line; the few with two are paid for both (BR-04), so both show.
  const lines = hit.payLines;

  return (
    <Item variant="outline" render={<Link to={`/personas/${hit.id}`} />}>
      <ItemMedia variant="icon">
        <UserRound aria-hidden />
      </ItemMedia>
      <ItemContent>
        <ItemTitle className="flex items-center gap-2">
          {hit.fullName}
          {hit.alias ? (
            <span className="text-xs font-normal text-muted-foreground">({hit.alias})</span>
          ) : null}
          {!hit.active ? <Badge variant="secondary">Dado de baja</Badge> : null}
        </ItemTitle>
        {lines.length === 0 ? (
          <ItemDescription>Sin obra</ItemDescription>
        ) : (
          lines.map((line) => (
            <ItemDescription key={line.id}>
              {line.position} · {line.siteName ?? 'Sin obra'} ·{' '}
              {line.supervisorName ?? 'Sin residente'} ·{' '}
              {line.weeklyWageCents === null
                ? 'Sin sueldo'
                : formatCents(line.weeklyWageCents)}
            </ItemDescription>
          ))
        )}
      </ItemContent>
    </Item>
  );
}
