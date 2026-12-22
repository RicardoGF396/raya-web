import { useState } from 'react';
import { CircleHalf, HardHat, Plus } from '@phosphor-icons/react';
import { Button, DropdownMenuItem, toast } from 'rgf-ds';
import { EntityAvatar } from '@/components/entity-avatar';
import { RecordTable, type RecordColumn } from '@/components/record-table/record-table';
import { StatusPill } from '@/components/status-pill';
import { requestErrorMessage } from '@/lib/request-error';
import { NewSupervisorDialog } from './catalog-dialogs';
import { CatalogPageShell } from './catalog-shell';
import { useSupervisors, useUpdateSupervisor } from './use-catalog';

type Supervisor = NonNullable<ReturnType<typeof useSupervisors>['data']>[number];

/** Residentes, edited in place: the name on click (Enter saves) and the estado from its cell. */
export function SupervisorsPage() {
  const [creating, setCreating] = useState(false);
  const { data: supervisors, isPending } = useSupervisors(true);
  const update = useUpdateSupervisor();

  const save = (input: Parameters<typeof update.mutateAsync>[0]) =>
    update.mutateAsync(input).catch((error: unknown) => {
      toast.error(requestErrorMessage(error));
      throw error;
    });

  const columns: RecordColumn<Supervisor>[] = [
    {
      key: 'estado',
      label: 'Estado',
      icon: <CircleHalf aria-hidden />,
      width: 160,
      cell: (supervisor) => (
        <StatusPill tone={supervisor.active ? 'success' : 'neutral'}>
          {supervisor.active ? 'Activo' : 'De baja'}
        </StatusPill>
      ),
      sort: (supervisor) => (supervisor.active ? 1 : 0),
      editor: {
        kind: 'select',
        value: (supervisor) => (supervisor.active ? 'active' : 'inactive'),
        options: [
          { value: 'active', label: <StatusPill tone="success">Activo</StatusPill> },
          { value: 'inactive', label: <StatusPill tone="neutral">De baja</StatusPill> },
        ],
        onSelect: (supervisor, value) =>
          void save({ id: supervisor.id, active: value === 'active' }).catch(() => undefined),
      },
    },
  ];

  return (
    <CatalogPageShell>
      <RecordTable<Supervisor>
        filterItems={{ activos: 'Activos', todos: 'Todos', baja: 'De baja' }}
        matchesFilter={(supervisor, filter) =>
          filter === 'todos' ? true : filter === 'baja' ? !supervisor.active : supervisor.active
        }
        matchesSearch={(supervisor, query) =>
          supervisor.name.toLowerCase().includes(query.toLowerCase())
        }
        searchPlaceholder="Buscar un residente…"
        primaryHeader="Residente"
        primaryIcon={<HardHat aria-hidden />}
        primaryCell={(supervisor) => (
          <span className="flex items-center gap-2">
            <EntityAvatar seed={supervisor.id} kind="person" size="sm" className="shrink-0" />
            <span className="truncate">{supervisor.name}</span>
          </span>
        )}
        primarySort={(supervisor) => supervisor.name}
        primaryEditor={{
          kind: 'text',
          value: (supervisor) => supervisor.name,
          prefix: (supervisor) => (
            <EntityAvatar seed={supervisor.id} kind="person" size="sm" className="shrink-0" />
          ),
          onCommit: (supervisor, name) => save({ id: supervisor.id, name }),
        }}
        columns={columns}
        rows={supervisors ?? []}
        loading={isPending}
        getRowId={(supervisor) => supervisor.id}
        isRowCancelled={(supervisor) => !supervisor.active}
        entityPlural="residentes"
        emptyDescription="Cada obra tiene un residente; da de alta al primero para asignarlo."
        rowActions={(supervisor) => (
          <DropdownMenuItem
            onClick={() =>
              void save({ id: supervisor.id, active: !supervisor.active }).catch(() => undefined)
            }
          >
            {supervisor.active ? 'Dar de baja' : 'Reactivar'}
          </DropdownMenuItem>
        )}
        actions={
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus aria-hidden />
            Nuevo residente
          </Button>
        }
      />

      <NewSupervisorDialog open={creating} onOpenChange={setCreating} />
    </CatalogPageShell>
  );
}
