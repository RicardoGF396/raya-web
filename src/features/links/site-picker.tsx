import { useMemo, useState } from 'react';
import { CaretUpDown, Check, X } from '@phosphor-icons/react';
import {
  Button,
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from 'rgf-ds';
import type { Site } from '@/features/catalog/use-catalog';
import { EntityAvatar } from '@/components/entity-avatar';
import { cn } from '@/lib/cn';

/// Accents and case do not matter: "anahuac" finds "Anáhuac".
const fold = (value: string) =>
  value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

interface SitePickerProps {
  id?: string;
  sites: Site[];
  /// One obra for an encargado's link; several for a residente's.
  multiple: boolean;
  value: string[];
  onChange: (siteIds: string[]) => void;
  /// Who already holds an active link for each obra, to say so next to it.
  holders: ReadonlyMap<string, string[]>;
  invalid?: boolean;
}

/**
 * Choosing the obra a link opens, out of a list that runs to dozens: a field that opens a
 * searchable list rather than every obra laid out as checkboxes. An encargado's link opens one
 * obra, so picking closes it; a residente's opens several, so it stays open while you tick them.
 */
export function SitePicker({
  id,
  sites,
  multiple,
  value,
  onChange,
  holders,
  invalid,
}: SitePickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const byId = useMemo(() => new Map(sites.map((site) => [site.id, site])), [sites]);
  const chosen = value.map((siteId) => byId.get(siteId)).filter((site): site is Site => !!site);

  // Matched here, not by Command: its fuzzy match keeps "Norte" for "nt". The residente counts,
  // so typing his name finds his obras.
  const shown = useMemo(() => {
    const term = fold(query.trim());
    if (term === '') return sites;
    return sites.filter((site) =>
      fold(`${site.name} ${site.supervisor?.name ?? ''}`).includes(term),
    );
  }, [sites, query]);

  const pick = (siteId: string) => {
    if (!multiple) {
      onChange([siteId]);
      setOpen(false);
      setQuery('');
      return;
    }
    onChange(
      value.includes(siteId) ? value.filter((other) => other !== siteId) : [...value, siteId],
    );
  };

  const only = chosen.length === 1 ? chosen[0] : undefined;
  const summary =
    chosen.length === 0
      ? multiple
        ? 'Elige sus obras'
        : 'Elige la obra'
      : only
        ? only.name
        : `${chosen.length} obras`;

  return (
    <div className="flex flex-col gap-2">
      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setQuery('');
        }}
      >
        <PopoverTrigger
          render={
            <Button
              id={id}
              variant="outline"
              role="combobox"
              aria-invalid={invalid || undefined}
              className="w-full justify-between font-normal"
            />
          }
        >
          <span className="flex min-w-0 items-center gap-2">
            {only ? <EntityAvatar seed={only.id} kind="site" size="sm" /> : null}
            <span className={cn('truncate', chosen.length === 0 && 'text-muted-foreground')}>
              {summary}
            </span>
          </span>
          <CaretUpDown aria-hidden className="text-muted-foreground" />
        </PopoverTrigger>
        <PopoverContent align="start" className="w-(--anchor-width) min-w-80 p-0">
          <Command shouldFilter={false} label="Obras" loop>
            <CommandInput
              value={query}
              onValueChange={setQuery}
              placeholder="Busca por obra o residente…"
              // Opening the list is to search it: the typing goes straight in, and Enter picks.
              autoFocus
            />
            <CommandList className="max-h-72">
              <CommandEmpty>Ninguna obra coincide.</CommandEmpty>
              {shown.length > 0 ? (
                <CommandGroup
                  heading={
                    query.trim() === ''
                      ? `${sites.length} obras con captura en celular`
                      : shown.length === 1
                        ? '1 obra'
                        : `${shown.length} obras`
                  }
                >
                  {shown.map((site) => {
                    const selected = value.includes(site.id);
                    const held = holders.get(site.id) ?? [];
                    return (
                      <CommandItem
                        key={site.id}
                        value={site.id}
                        onSelect={() => pick(site.id)}
                        aria-selected={selected}
                        className="gap-3 py-2"
                      >
                        <EntityAvatar seed={site.id} kind="site" size="sm" />
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate text-sm">{site.name}</span>
                          <span className="truncate text-xs text-muted-foreground">
                            {site.supervisor?.name ?? 'Sin residente'}
                            {held.length > 0 ? ` · Ya tiene link: ${held.join(', ')}` : ''}
                          </span>
                        </span>
                        <Check
                          aria-hidden
                          className={cn('size-4 shrink-0', selected ? 'opacity-100' : 'opacity-0')}
                        />
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
              ) : null}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      {/* Several obras: what was ticked stays visible, and each can be taken off without
          opening the list again. */}
      {multiple && chosen.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5" aria-label="Obras elegidas">
          {chosen.map((site) => (
            <li
              key={site.id}
              className="flex items-center gap-1.5 rounded-full border border-border bg-muted/40 py-0.5 pr-1 pl-1.5 text-xs"
            >
              <EntityAvatar seed={site.id} kind="site" size="sm" className="size-4" />
              {site.name}
              <button
                type="button"
                onClick={() => onChange(value.filter((other) => other !== site.id))}
                className="grid size-4 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label={`Quitar ${site.name}`}
              >
                <X className="size-3" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
