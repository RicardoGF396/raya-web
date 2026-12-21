import { useState } from 'react';
import { Plus } from '@phosphor-icons/react';
import {
  Badge,
  Button,
  DataTableShell,
  DropdownMenuItem,
  Spinner,
  type DataColumn,
} from 'rgf-ds';
import { useSetSupervisorActive, useSupervisors } from './use-catalog';
import { NewSupervisorDialog } from './catalog-dialogs';
import { CatalogPageShell } from './catalog-shell';

type Supervisor = NonNullable<ReturnType<typeof useSupervisors>['data']>[number];

export function SupervisorsPage() {
  const [creating, setCreating] = useState(false);
  const { data: supervisors, isPending } = useSupervisors(true);
  const setActive = useSetSupervisorActive();

  const columns: DataColumn<Supervisor>[] = [
    {
      key: 'estado',
      label: 'Estado',
      cell: (supervisor) => (
        <Badge variant={supervisor.active ? 'default' : 'secondary'}>
          {supervisor.active ? 'Activo' : 'De baja'}
        </Badge>
      ),
      sort: (supervisor) => (supervisor.active ? 1 : 0),
    },
  ];

  return (
    <CatalogPageShell
      title="Residentes"
      description="Quién está a cargo de cada obra."
      actions={
        <Button size="sm" onClick={() => setCreating(true)}>
          <Plus aria-hidden />
          Nuevo residente
        </Button>
      }
    >
      {isPending ? (
        <Spinner className="size-4" aria-label="Cargando…" />
      ) : (
        <DataTableShell<Supervisor>
          metrics={[]}
          hidePeriodFilter
          filterItems={{ activos: 'Activos', todos: 'Todos', baja: 'De baja' }}
          matchesFilter={(supervisor, filter) =>
            filter === 'todos' ? true : filter === 'baja' ? !supervisor.active : supervisor.active
          }
          matchesSearch={(supervisor, query) =>
            supervisor.name.toLowerCase().includes(query.toLowerCase())
          }
          searchPlaceholder="Buscar un residente…"
          primaryHeader="Nombre"
          primaryCell={(supervisor) => supervisor.name}
          primarySort={(supervisor) => supervisor.name}
          columns={columns}
          rows={supervisors ?? []}
          getRowId={(supervisor) => supervisor.id}
          isRowCancelled={(supervisor) => !supervisor.active}
          entityPlural="residentes"
          rowActions={(supervisor) => (
            <DropdownMenuItem
              disabled={setActive.isPending}
              onClick={() => setActive.mutate({ id: supervisor.id, active: !supervisor.active })}
            >
              {supervisor.active ? 'Dar de baja' : 'Reactivar'}
            </DropdownMenuItem>
          )}
        />
      )}

      <NewSupervisorDialog open={creating} onOpenChange={setCreating} />
    </CatalogPageShell>
  );
}
