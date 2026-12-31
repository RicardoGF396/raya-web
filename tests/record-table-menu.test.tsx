import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { DropdownMenuItem } from 'rgf-ds';
import { describe, expect, it, vi } from 'vitest';
import { RecordTable } from '@/components/record-table/record-table';

interface Row {
  id: string;
  name: string;
}

// The row menu is Base UI's ContextMenu (imported here) filled with rgf-ds menu items (Base UI's
// Menu, imported by rgf-ds). Both must see one copy of Base UI, or right-click throws error #36.
describe('RecordTable row menu', () => {
  it('opens on right-click with rgf-ds menu items', async () => {
    const onPick = vi.fn();
    render(
      <MemoryRouter>
        <RecordTable<Row>
          filterItems={{ all: 'Todos' }}
          matchesFilter={() => true}
          matchesSearch={() => true}
          primaryHeader="Nombre"
          primaryCell={(row) => row.name}
          columns={[]}
          rows={[{ id: '1', name: 'Obra de prueba' }]}
          getRowId={(row) => row.id}
          entityPlural="obras"
          rowActions={() => <DropdownMenuItem onClick={onPick}>Editar</DropdownMenuItem>}
        />
      </MemoryRouter>,
    );

    fireEvent.contextMenu(screen.getByText('Obra de prueba'));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Editar' }));
    expect(onPick).toHaveBeenCalledOnce();
  });
});
