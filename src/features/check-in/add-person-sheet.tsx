import { useState } from 'react';
import { MagnifyingGlass } from '@phosphor-icons/react';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  Spinner,
} from 'rgf-ds';
import { useCheckInSearch, type CheckInSearchHit } from './use-check-in';

interface AddPersonSheetProps {
  token: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (hit: CheckInSearchHit) => void;
}

/** Somebody who came to work and is not on today's list. Normis reviews them afterwards. */
export function AddPersonSheet({ token, open, onOpenChange, onPick }: AddPersonSheetProps) {
  const [term, setTerm] = useState('');
  const search = useCheckInSearch(token, term);
  const searching = term.trim().length >= 2;

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) setTerm('');
        onOpenChange(next);
      }}
    >
      {/* TODO(rgf-ds): DS-11, as in sign-sheet.tsx. */}
      <SheetContent side="bottom" className="flex flex-col gap-0 p-0 data-[side=bottom]:h-[85dvh]">
        <SheetHeader className="border-b border-border p-4 pr-12">
          <SheetTitle className="text-lg">Agregar a alguien</SheetTitle>
          <SheetDescription>Búscalo por su nombre. Normis revisa después a quien se agregue aquí.</SheetDescription>
        </SheetHeader>
        <div className="p-4">
          <InputGroup className="h-12">
            <InputGroupAddon>
              <MagnifyingGlass aria-hidden />
            </InputGroupAddon>
            <InputGroupInput
              autoFocus
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              placeholder="Nombre o apodo"
              aria-label="Buscar por nombre"
              className="text-base"
              enterKeyHint="search"
            />
          </InputGroup>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
          {!searching ? (
            <p className="text-sm text-muted-foreground">Escribe al menos dos letras.</p>
          ) : search.isPending ? (
            <Spinner aria-label="Buscando…" />
          ) : search.isError ? (
            <p className="text-sm text-destructive">{search.error.message}</p>
          ) : search.data.length === 0 ? (
            <p className="text-sm text-muted-foreground">No encontramos a nadie con ese nombre. Avísale a Normis.</p>
          ) : (
            <ItemGroup className="gap-2">
              {search.data.map((hit) => (
                <Item
                  key={hit.payLineId}
                  variant="outline"
                  render={<button type="button" onClick={() => onPick(hit)} />}
                  className="min-h-14 w-full text-left"
                >
                  <ItemContent>
                    <ItemTitle className="text-base">{hit.workerName}</ItemTitle>
                    <ItemDescription>
                      {hit.position}
                      {hit.alias ? ` · ${hit.alias}` : ''}
                    </ItemDescription>
                  </ItemContent>
                </Item>
              ))}
            </ItemGroup>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
