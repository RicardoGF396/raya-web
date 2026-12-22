import { useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { CaretUpDown, Check, PencilSimple, Plus, Trash } from '@phosphor-icons/react';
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
  Spinner,
  toast,
} from 'rgf-ds';
import { cn } from '@/lib/cn';
import {
  useCreatePosition,
  useDeletePosition,
  usePositions,
  useRenamePosition,
  type Position,
} from './use-catalog';

/// The API's key: accents dropped, spaces collapsed, upper case. "albanil" finds "Albañil".
const positionKey = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();

const peopleLabel = (count: number) => (count === 1 ? '1 persona' : `${count} personas`);
const errorText = (error: unknown) =>
  error instanceof Error ? error.message : 'No se pudo guardar.';

/**
 * Picks a puesto, and keeps the catalog, all in one place: type to search, pick one, or create what
 * you typed when it is not there. Each puesto can be renamed in its row, which renames it for
 * everyone who has it, and deleted while nobody has it; once somebody does, it can only be renamed.
 */
export function PositionPicker({
  id,
  value,
  onChange,
  invalid,
}: {
  id?: string;
  value: string;
  onChange: (name: string) => void;
  invalid?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const positions = usePositions();
  const create = useCreatePosition();

  const term = positionKey(query);
  const shown = useMemo(
    () => (positions.data ?? []).filter((position) => positionKey(position.name).includes(term)),
    [positions.data, term],
  );
  const exact = (positions.data ?? []).some((position) => positionKey(position.name) === term);
  const selectedKey = positionKey(value);

  const choose = (name: string) => {
    onChange(name);
    setOpen(false);
  };
  const createTyped = async () => {
    try {
      const created = await create.mutateAsync(query.trim());
      choose(created.name);
    } catch (error) {
      toast.error(errorText(error));
    }
  };

  return (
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
        <span className={cn('truncate', !value && 'text-muted-foreground')}>
          {value || 'Elige un puesto'}
        </span>
        <CaretUpDown aria-hidden className="text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-(--anchor-width) min-w-72 p-0">
        {/* Filtered here, not by Command: its fuzzy match would keep "Peón" for "pn", and the
            create row has to know whether what was typed already exists. */}
        <Command shouldFilter={false} label="Puestos" loop>
          <CommandInput
            value={query}
            onValueChange={setQuery}
            placeholder="Busca o escribe un puesto nuevo…"
          />
          <CommandList className="max-h-72">
            {positions.isPending ? (
              <div className="flex justify-center py-6">
                <Spinner />
              </div>
            ) : (
              <>
                <CommandEmpty>
                  {query.trim() === ''
                    ? 'Todavía no hay puestos. Escribe uno para crearlo.'
                    : 'Ningún puesto se llama así.'}
                </CommandEmpty>
                {shown.length > 0 ? (
                  <CommandGroup>
                    {shown.map((position) => (
                      <PositionRow
                        key={position.id}
                        position={position}
                        selected={positionKey(position.name) === selectedKey}
                        onChoose={() => choose(position.name)}
                        onRenamed={(name) => {
                          if (positionKey(position.name) === selectedKey) onChange(name);
                        }}
                        onDeleted={() => {
                          if (positionKey(position.name) === selectedKey) onChange('');
                        }}
                      />
                    ))}
                  </CommandGroup>
                ) : null}
                {query.trim() !== '' && !exact ? (
                  <CommandGroup forceMount>
                    <CommandItem
                      value="__create"
                      forceMount
                      disabled={create.isPending}
                      onSelect={() => void createTyped()}
                    >
                      {create.isPending ? <Spinner /> : <Plus aria-hidden />}
                      <span className="truncate">
                        Crear <span className="font-medium">“{query.trim()}”</span>
                      </span>
                    </CommandItem>
                  </CommandGroup>
                ) : null}
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

type RowMode = 'view' | 'rename' | 'confirm-delete';

function PositionRow({
  position,
  selected,
  onChoose,
  onRenamed,
  onDeleted,
}: {
  position: Position;
  selected: boolean;
  onChoose: () => void;
  onRenamed: (name: string) => void;
  onDeleted: () => void;
}) {
  const [mode, setMode] = useState<RowMode>('view');
  const [draft, setDraft] = useState(position.name);
  const rename = useRenamePosition();
  const remove = useDeletePosition();
  const cancelled = useRef(false);
  const inUse = position.payLines > 0;

  const saveRename = async () => {
    const name = draft.replace(/\s+/g, ' ').trim();
    if (name === '' || name === position.name) {
      setMode('view');
      return;
    }
    try {
      const updated = await rename.mutateAsync({ id: position.id, name });
      onRenamed(updated.name);
      setMode('view');
      if (position.payLines > 0) {
        toast.success(`Se renombró para ${peopleLabel(position.payLines)}.`);
      }
    } catch (error) {
      toast.error(errorText(error));
    }
  };
  const confirmDelete = async () => {
    try {
      await remove.mutateAsync(position.id);
      onDeleted();
    } catch (error) {
      toast.error(errorText(error));
      setMode('view');
    }
  };

  // The list's arrows and Enter belong to the field while it is being typed in.
  const stopListKeys = (event: KeyboardEvent<HTMLElement>) => {
    if (['ArrowUp', 'ArrowDown', 'Enter', 'Escape', 'Home', 'End'].includes(event.key)) {
      event.stopPropagation();
    }
  };

  if (mode === 'rename') {
    return (
      <div className="flex items-center gap-2 px-2 py-1">
        <PencilSimple aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        <input
          autoFocus
          aria-label={`Nuevo nombre de ${position.name}`}
          value={draft}
          disabled={rename.isPending}
          onFocus={(event) => event.target.select()}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            stopListKeys(event);
            if (event.key === 'Enter') {
              event.preventDefault();
              void saveRename();
            }
            if (event.key === 'Escape') {
              event.preventDefault();
              cancelled.current = true;
              setDraft(position.name);
              setMode('view');
            }
          }}
          onBlur={() => {
            if (cancelled.current) {
              cancelled.current = false;
              return;
            }
            void saveRename();
          }}
          className="h-7 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
        />
        {rename.isPending ? <Spinner /> : null}
      </div>
    );
  }

  if (mode === 'confirm-delete') {
    return (
      <div
        className="flex items-center gap-2 px-2 py-1 text-sm"
        role="group"
        aria-label={`Eliminar ${position.name}`}
        onKeyDown={stopListKeys}
      >
        <span className="min-w-0 flex-1 truncate">
          ¿Eliminar <span className="font-medium">{position.name}</span>?
        </span>
        <Button
          size="xs"
          variant="ghost"
          onClick={() => setMode('view')}
          disabled={remove.isPending}
        >
          No
        </Button>
        <Button
          size="xs"
          variant="destructive"
          autoFocus
          onClick={() => void confirmDelete()}
          disabled={remove.isPending}
        >
          {remove.isPending ? <Spinner /> : null}
          Eliminar
        </Button>
      </div>
    );
  }

  return (
    <CommandItem value={position.id} onSelect={onChoose} className="group/position pr-1">
      <Check aria-hidden className={cn('size-4', selected ? 'opacity-100' : 'opacity-0')} />
      <span className="min-w-0 flex-1 truncate">{position.name}</span>
      <span className="text-xs text-muted-foreground tabular-nums group-hover/position:hidden group-data-[selected=true]/position:hidden">
        {position.people > 0 ? peopleLabel(position.people) : 'Sin personas'}
      </span>
      {/* The row's own tools, shown on the highlighted row. A pointer press here must not pick the
          puesto, so they stop it before the item hears it. */}
      <span className="hidden items-center group-hover/position:flex group-data-[selected=true]/position:flex">
        <RowTool
          label={`Renombrar ${position.name}`}
          onPress={() => {
            setDraft(position.name);
            setMode('rename');
          }}
        >
          <PencilSimple aria-hidden />
        </RowTool>
        <RowTool
          label={
            inUse
              ? `No se puede eliminar: ${peopleLabel(position.payLines)} lo tienen. Puedes renombrarlo.`
              : `Eliminar ${position.name}`
          }
          disabled={inUse}
          onPress={() => setMode('confirm-delete')}
        >
          <Trash aria-hidden />
        </RowTool>
      </span>
    </CommandItem>
  );
}

function RowTool({
  label,
  disabled,
  onPress,
  children,
}: {
  label: string;
  disabled?: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <span title={label} className="inline-flex">
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        aria-label={label}
        aria-disabled={disabled || undefined}
        className={cn('text-muted-foreground hover:text-foreground', disabled && 'opacity-40')}
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          event.stopPropagation();
          event.preventDefault();
          if (!disabled) onPress();
        }}
      >
        {children}
      </Button>
    </span>
  );
}
