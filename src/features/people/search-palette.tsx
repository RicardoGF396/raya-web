import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  ArrowRight,
  Briefcase,
  Buildings,
  HardHat,
  MagnifyingGlass,
  UserCircle,
} from '@phosphor-icons/react';
import {
  Badge,
  CommandDialog,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  Kbd,
  Spinner,
} from 'rgf-ds';
import { ALL, RECORD_PATHS, type NavEntry } from '@/app/navigation';
import { EntityAvatar } from '@/components/entity-avatar';
import { RecordIcon } from '@/components/record-icon';
import { formatCents } from '@/lib/format';
import { MIN_SEARCH_LENGTH, useWorkerSearch, type SearchHit } from './use-people';
import { useWorkerSheet } from './use-worker-sheet';

function useDebounced(value: string, delay: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

interface SearchPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/// Accents and case do not matter when matching a page's name: "nomina" finds "Nómina".
const fold = (value: string) =>
  value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/**
 * ⌘K: the pages, and the people. Empty, it lists where you can go; typing narrows the pages and
 * looks people up, each with their face, puesto, obra and residente. A person opens in the drawer
 * over the page you are on, so closing it returns you to the row you were on.
 */
export function SearchPalette({ open, onOpenChange }: SearchPaletteProps) {
  const [term, setTerm] = useState('');
  const navigate = useNavigate();
  const sheet = useWorkerSheet();
  // A name is one request, not one per letter; until it goes out the panel already says it is
  // searching.
  const debounced = useDebounced(term.trim(), 200);
  const { data, isFetching, isError, error } = useWorkerSearch(debounced);

  // A stale term behind a closed panel would show last week's answer when it opens again.
  useEffect(() => {
    if (!open) setTerm('');
  }, [open]);

  const trimmed = term.trim();
  const searchingPeople = trimmed.length >= MIN_SEARCH_LENGTH;
  const hits = searchingPeople ? (data ?? []) : [];
  const waiting = searchingPeople && (debounced !== trimmed || isFetching);
  const pages =
    trimmed === ''
      ? ALL
      : ALL.filter((page) =>
          // The hint only from three letters, or "an" would bring up every page with "semana".
          fold(trimmed.length >= 3 ? `${page.label} ${page.hint}` : page.label).includes(
            fold(trimmed),
          ),
        );

  const goTo = (page: NavEntry) => {
    onOpenChange(false);
    void navigate(page.to);
  };
  const openWorker = (id: string) => {
    onOpenChange(false);
    sheet.open(id);
  };

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Buscar"
      description="Busca una persona por nombre o apodo, o una página. Las flechas recorren la lista y Enter la abre."
      // TODO(rgf-ds): DS-22 — DialogContent caps itself at sm:max-w-sm; the palette needs room
      // for a face, a name and the puesto, obra and residente on one line.
      className="sm:max-w-2xl"
      // The API matches people by trigram, so "juan per" finds "Juan Pérez". Letting the list
      // filter again on the client would throw away exactly the matches that search exists for.
      commandProps={{ shouldFilter: false, loop: true }}
    >
      <CommandInput
        value={term}
        onValueChange={setTerm}
        placeholder="Busca una persona o una página…"
        autoFocus
      />
      <CommandList className="max-h-[26rem] px-1 pb-1">
        {/* The states live outside any CommandGroup: the list hides a group with no items in it,
            which left the panel blank while a search was on its way and read as "nobody". */}
        {searchingPeople && isError ? (
          <div role="alert" className="px-3 py-4 text-sm text-destructive">
            {error instanceof Error ? error.message : 'Ocurrió un error. Intenta de nuevo.'}
          </div>
        ) : searchingPeople && hits.length === 0 && waiting ? (
          <div
            role="status"
            className="flex items-center gap-2 px-3 py-4 text-sm text-muted-foreground"
          >
            <Spinner className="size-4" aria-hidden />
            Buscando a “{trimmed}”…
          </div>
        ) : searchingPeople && hits.length === 0 ? (
          <p className="px-3 py-4 text-sm text-muted-foreground">
            Nadie coincide con ese nombre. No hacen falta acentos.
          </p>
        ) : trimmed.length > 0 && !searchingPeople ? (
          <p className="px-3 pt-3 pb-1 text-xs text-muted-foreground">
            Escribe al menos dos letras para buscar personas.
          </p>
        ) : null}

        {hits.length > 0 ? (
          <CommandGroup
            heading={
              <span className="flex items-center gap-2">
                {hits.length === 1 ? '1 persona' : `${hits.length} personas`}
                {waiting ? <Spinner className="size-3" aria-label="Buscando" /> : null}
              </span>
            }
            // The previous answer stays while the next one loads, dimmed, so the list never jumps
            // to empty between two letters.
            className={waiting ? 'opacity-60 transition-opacity' : undefined}
          >
            {hits.map((hit) => (
              <WorkerHit key={hit.id} hit={hit} onSelect={() => openWorker(hit.id)} />
            ))}
          </CommandGroup>
        ) : null}

        {hits.length > 0 && pages.length > 0 ? <CommandSeparator className="my-1" /> : null}

        {pages.length > 0 ? (
          <CommandGroup heading="Páginas">
            {pages.map((page) => (
              <PageItem key={page.to} page={page} onSelect={() => goTo(page)} />
            ))}
          </CommandGroup>
        ) : null}
      </CommandList>

      <div className="flex items-center gap-4 border-t border-border px-3 py-2 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <Kbd>↑</Kbd>
          <Kbd>↓</Kbd>
          recorrer
        </span>
        <span className="flex items-center gap-1.5">
          <Kbd>↵</Kbd>
          abrir
        </span>
        <span className="flex items-center gap-1.5">
          <Kbd>esc</Kbd>
          cerrar
        </span>
        <span className="ml-auto flex items-center gap-1.5">
          <MagnifyingGlass aria-hidden className="size-3.5" />
          Personas desde dos letras
        </span>
      </div>
    </CommandDialog>
  );
}

function PageItem({ page, onSelect }: { page: NavEntry; onSelect: () => void }) {
  const Glyph = page.icon;
  return (
    <CommandItem value={`page:${page.to}`} onSelect={onSelect} className="group gap-3 py-2">
      <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-border bg-card">
        {RECORD_PATHS.has(page.to) ? (
          <RecordIcon icon={Glyph} />
        ) : (
          <Glyph aria-hidden className="size-4 text-muted-foreground" />
        )}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="text-sm font-medium">{page.label}</span>
        <span className="truncate text-xs text-muted-foreground">{page.hint}</span>
      </span>
      <ArrowRight
        aria-hidden
        className="ml-auto size-3.5 text-muted-foreground opacity-0 group-data-[selected=true]:opacity-100"
      />
    </CommandItem>
  );
}

function WorkerHit({ hit, onSelect }: { hit: SearchHit; onSelect: () => void }) {
  // Most people hold one pay line; the few with two are paid for both (BR-04): the first leads,
  // the others are counted.
  const [first, ...more] = hit.payLines;

  return (
    <CommandItem
      value={`person:${hit.id}`}
      onSelect={onSelect}
      className="group items-center gap-3 py-2"
    >
      <EntityAvatar
        seed={hit.id}
        kind="person"
        className={!hit.active ? 'opacity-50' : undefined}
      />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate text-sm font-medium">{hit.fullName}</span>
          {hit.alias ? (
            <span className="truncate text-xs text-muted-foreground">“{hit.alias}”</span>
          ) : null}
          {!hit.active ? <Badge variant="secondary">Dado de baja</Badge> : null}
        </span>
        <span className="flex min-w-0 items-center gap-3 text-xs text-muted-foreground">
          {first ? (
            <>
              <Meta icon={Briefcase}>{first.position}</Meta>
              <Meta icon={Buildings}>{first.siteName ?? 'Sin obra'}</Meta>
              <Meta icon={HardHat}>{first.supervisorName ?? 'Sin residente'}</Meta>
              {more.length > 0 ? (
                <span className="shrink-0 rounded-full bg-muted px-1.5 py-px text-[0.7rem]">
                  +{more.length} {more.length === 1 ? 'puesto' : 'puestos'}
                </span>
              ) : null}
            </>
          ) : (
            <Meta icon={UserCircle}>Sin puesto</Meta>
          )}
        </span>
      </span>
      {first ? (
        <span className="flex shrink-0 flex-col items-end gap-0.5">
          <span
            className={
              first.weeklyWageCents === null ? 'text-xs text-warning' : 'text-sm tabular-nums'
            }
          >
            {first.weeklyWageCents === null ? 'Sin sueldo' : formatCents(first.weeklyWageCents)}
          </span>
          {first.weeklyWageCents !== null ? (
            <span className="text-[0.7rem] text-muted-foreground">por semana</span>
          ) : null}
        </span>
      ) : null}
    </CommandItem>
  );
}

function Meta({ icon: Glyph, children }: { icon: typeof Briefcase; children: React.ReactNode }) {
  return (
    <span className="flex min-w-0 items-center gap-1">
      <Glyph aria-hidden className="size-3.5 shrink-0" />
      <span className="truncate">{children}</span>
    </span>
  );
}
