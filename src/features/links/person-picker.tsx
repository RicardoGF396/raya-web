import { useState } from 'react';
import { CaretUpDown, Check } from '@phosphor-icons/react';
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
} from 'rgf-ds';
import { EntityAvatar } from '@/components/entity-avatar';
import { cn } from '@/lib/cn';

export interface PersonOption {
  id: string;
  name: string;
  /// A second line: their position, their obras.
  detail?: string;
  /// Why the person cannot be picked (they already have a link); shown on the second line.
  unavailable?: string;
}

interface PersonPickerProps {
  id?: string;
  /// What the list is called, for screen readers.
  label: string;
  placeholder: string;
  searchPlaceholder: string;
  emptyText: string;
  options: PersonOption[];
  value: string | null;
  onChange: (id: string) => void;
  /// The search is the caller's: it may go to the server (workers) or stay local (residentes).
  query: string;
  onQueryChange: (query: string) => void;
  loading?: boolean;
  disabled?: boolean;
  invalid?: boolean;
  /// The chosen person's name, when they are not among the options a search left on screen.
  chosenName?: string;
}

/**
 * Picking the person a link is for, out of a catalog: a field that opens a searchable list, the
 * same shape as the obra picker. People who cannot be picked stay in the list, with the reason.
 */
export function PersonPicker({
  id,
  label,
  placeholder,
  searchPlaceholder,
  emptyText,
  options,
  value,
  onChange,
  query,
  onQueryChange,
  loading = false,
  disabled = false,
  invalid,
  chosenName,
}: PersonPickerProps) {
  const [open, setOpen] = useState(false);
  const name = options.find((option) => option.id === value)?.name ?? chosenName;

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) onQueryChange('');
      }}
    >
      <PopoverTrigger
        disabled={disabled}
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
          {value && name ? <EntityAvatar seed={value} kind="person" size="sm" /> : null}
          <span className={cn('truncate', !name && 'text-muted-foreground')}>
            {name ?? placeholder}
          </span>
        </span>
        <CaretUpDown aria-hidden className="text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-(--anchor-width) min-w-80 p-0">
        <Command shouldFilter={false} label={label} loop>
          <CommandInput
            value={query}
            onValueChange={onQueryChange}
            placeholder={searchPlaceholder}
            autoFocus
          />
          <CommandList className="max-h-72">
            {/* Outside the group: cmdk hides a group with no items, and this has none. */}
            {loading && options.length === 0 ? (
              <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
                <Spinner aria-hidden />
                Buscando…
              </div>
            ) : (
              <CommandEmpty>{emptyText}</CommandEmpty>
            )}
            {options.length > 0 ? (
              <CommandGroup>
                {options.map((option) => {
                  const selected = option.id === value;
                  return (
                    <CommandItem
                      key={option.id}
                      value={option.id}
                      disabled={option.unavailable !== undefined}
                      onSelect={() => {
                        onChange(option.id);
                        setOpen(false);
                        onQueryChange('');
                      }}
                      aria-selected={selected}
                      className="gap-3 py-2"
                    >
                      <EntityAvatar seed={option.id} kind="person" size="sm" />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate text-sm">{option.name}</span>
                        {option.detail || option.unavailable ? (
                          <span className="truncate text-xs text-muted-foreground">
                            {[option.detail, option.unavailable].filter(Boolean).join(' · ')}
                          </span>
                        ) : null}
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
  );
}
