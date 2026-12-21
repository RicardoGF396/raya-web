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
import { useSites, useUpdateSite } from './use-catalog';
import { NewSiteDialog } from './catalog-dialogs';
import { CatalogPageShell } from './catalog-shell';

type Site = NonNullable<ReturnType<typeof useSites>['data']>[number];

/** Nothing here is deleted: a baja deactivates, because old weeks still have to read (BR-16). */
export function SitesPage() {
  const [creating, setCreating] = useState(false);
  // Every site is fetched and the toolbar filters them, so switching to "de baja" costs no request.
  const { data: sites, isPending } = useSites(true);
  const updateSite = useUpdateSite();

  const columns: DataColumn<Site>[] = [
    {
      key: 'supervisor',
      label: 'Residente',
      cell: (site) => site.supervisor?.name ?? 'Sin residente',
      sort: (site) => site.supervisor?.name ?? '',
    },
    {
      key: 'estado',
      label: 'Estado',
      cell: (site) => (
        <Badge variant={site.active ? 'default' : 'secondary'}>
          {site.active ? 'Activa' : 'De baja'}
        </Badge>
      ),
      sort: (site) => (site.active ? 1 : 0),
    },
  ];

  return (
    <CatalogPageShell
      title="Obras"
      description="Dónde trabaja la gente. Cada obra tiene un residente a cargo."
      actions={
        <Button size="sm" onClick={() => setCreating(true)}>
          <Plus aria-hidden />
          Nueva obra
        </Button>
      }
    >
      {isPending ? (
        <Spinner className="size-4" aria-label="Cargando…" />
      ) : (
        <DataTableShell<Site>
          metrics={[]}
          hidePeriodFilter
          filterItems={{ activas: 'Activas', todas: 'Todas', baja: 'De baja' }}
          matchesFilter={(site, filter) =>
            filter === 'todas' ? true : filter === 'baja' ? !site.active : site.active
          }
          matchesSearch={(site, query) =>
            `${site.name} ${site.supervisor?.name ?? ''}`.toLowerCase().includes(query.toLowerCase())
          }
          searchPlaceholder="Buscar una obra…"
          primaryHeader="Nombre"
          primaryCell={(site) => site.name}
          primarySort={(site) => site.name}
          columns={columns}
          rows={sites ?? []}
          getRowId={(site) => site.id}
          isRowCancelled={(site) => !site.active}
          entityPlural="obras"
          rowActions={(site) => (
            <DropdownMenuItem
              disabled={updateSite.isPending}
              onClick={() => updateSite.mutate({ id: site.id, active: !site.active })}
            >
              {site.active ? 'Dar de baja' : 'Reactivar'}
            </DropdownMenuItem>
          )}
        />
      )}

      <NewSiteDialog open={creating} onOpenChange={setCreating} />
    </CatalogPageShell>
  );
}
