import { useState } from 'react';
import { MagnifyingGlass, Plus } from '@phosphor-icons/react';
import { Button, Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle, Kbd } from 'rgf-ds';
import { NewWorkerDialog } from './catalog-dialogs';
import { CatalogPageShell } from './catalog-shell';

/**
 * Six hundred people do not make a list worth scrolling, so this page is the alta and the search
 * panel is the lookup. The empty state says that out loud rather than leaving a blank page.
 */
export function WorkersPage() {
  const [creating, setCreating] = useState(false);

  return (
    <CatalogPageShell
      title="Trabajadores"
      description="Se dan de alta aquí y se encuentran buscando."
      actions={
        <Button size="sm" onClick={() => setCreating(true)}>
          <Plus aria-hidden />
          Nuevo trabajador
        </Button>
      }
    >
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <MagnifyingGlass aria-hidden />
          </EmptyMedia>
          <EmptyTitle>Busca a quien necesites</EmptyTitle>
          <EmptyDescription>
            Abre el buscador con <Kbd>⌘K</Kbd> o <Kbd>/</Kbd> y escribe al menos dos letras. No
            hacen falta acentos.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>

      <NewWorkerDialog open={creating} onOpenChange={setCreating} />
    </CatalogPageShell>
  );
}
