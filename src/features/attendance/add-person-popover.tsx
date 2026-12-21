import { useState } from 'react';
import { MagnifyingGlass, Plus } from '@phosphor-icons/react';
import {
  Button,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Spinner,
} from 'rgf-ds';
import { useWorkerSearch } from '@/features/people/use-people';
import type { HandAddedPayLine } from './matrix-model';

interface AddPersonPopoverProps {
  /// Pay lines already on the grid, so they are not offered twice.
  present: ReadonlySet<string>;
  disabled: boolean;
  onAdd: (line: HandAddedPayLine) => void;
}

/** "Botón para agregar a alguien que no está en la lista, por búsqueda." */
export function AddPersonPopover({ present, disabled, onAdd }: AddPersonPopoverProps) {
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState('');
  const search = useWorkerSearch(term);
  const searching = term.trim().length >= 2;

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setTerm('');
      }}
    >
      <PopoverTrigger render={<Button variant="outline" disabled={disabled} />}>
        <Plus aria-hidden />
        Agregar persona
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-2">
        <InputGroup>
          <InputGroupAddon>
            <MagnifyingGlass aria-hidden />
          </InputGroupAddon>
          <InputGroupInput
            autoFocus
            aria-label="Buscar a la persona por nombre"
            placeholder="Nombre o apodo"
            value={term}
            onChange={(event) => setTerm(event.target.value)}
          />
          {search.isFetching ? (
            <InputGroupAddon align="inline-end">
              <Spinner />
            </InputGroupAddon>
          ) : null}
        </InputGroup>

        <div className="mt-2 flex max-h-72 flex-col overflow-y-auto" role="list">
          {!searching ? (
            <p className="px-2 py-3 text-sm text-muted-foreground">Escribe al menos dos letras.</p>
          ) : search.data && search.data.length === 0 ? (
            <p className="px-2 py-3 text-sm text-muted-foreground">Nadie se llama así.</p>
          ) : (
            (search.data ?? []).flatMap((hit) =>
              hit.payLines.map((line) => {
                const already = present.has(line.id);
                return (
                  <button
                    key={line.id}
                    type="button"
                    role="listitem"
                    disabled={already}
                    onClick={() => {
                      onAdd({
                        workerId: hit.id,
                        workerName: hit.fullName,
                        alias: hit.alias,
                        active: hit.active,
                        payLineId: line.id,
                        position: line.position,
                        weeklyWageCents: line.weeklyWageCents,
                      });
                      setOpen(false);
                      setTerm('');
                    }}
                    className="flex flex-col items-start rounded-md px-2 py-1.5 text-left text-sm outline-none hover:bg-accent focus-visible:bg-accent disabled:cursor-default disabled:opacity-50"
                  >
                    <span className="font-medium">{hit.fullName}</span>
                    <span className="text-xs text-muted-foreground">
                      {line.position} · {line.siteName ?? 'Sin obra'}
                      {already ? ' · ya está en la lista' : ''}
                    </span>
                  </button>
                );
              }),
            )
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
