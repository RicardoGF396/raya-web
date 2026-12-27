import { useState } from 'react';
import { Buildings, CircleHalf, DeviceMobile, HardHat, MapPin, Plus } from '@phosphor-icons/react';
import { Button, DropdownMenuItem, toast } from 'rgf-ds';
import { EntityAvatar } from '@/components/entity-avatar';
import { RecordTable, type RecordColumn } from '@/components/record-table/record-table';
import { StatusPill } from '@/components/status-pill';
import { requestErrorMessage } from '@/lib/request-error';
import { NewSiteDialog } from './catalog-dialogs';
import { CatalogPageShell } from './catalog-shell';
import { useSites, useSupervisors, useUpdateSite } from './use-catalog';

type Site = NonNullable<ReturnType<typeof useSites>['data']>[number];

const NO_SUPERVISOR = 'none';

/**
 * Obras, edited where they are shown: the name on click (Enter saves), residente, captura and
 * estado from their cell's options. Nothing is deleted: a baja deactivates, because old weeks still
 * have to read (BR-16).
 */
export function SitesPage() {
  const [creating, setCreating] = useState(false);
  // Every site is fetched and the toolbar filters them, so switching to "de baja" costs no request.
  const { data: sites, isPending } = useSites(true);
  const { data: supervisors = [] } = useSupervisors();
  const updateSite = useUpdateSite();

  const save = (input: Parameters<typeof updateSite.mutateAsync>[0]) =>
    updateSite.mutateAsync(input).catch((error: unknown) => {
      toast.error(requestErrorMessage(error));
      throw error;
    });

  const columns: RecordColumn<Site>[] = [
    {
      key: 'direccion',
      label: 'Dirección',
      icon: <MapPin aria-hidden />,
      width: 300,
      cell: (site) =>
        site.address ? (
          <span className="truncate" title={site.address}>
            {site.address}
          </span>
        ) : (
          <span className="text-muted-foreground">Sin dirección</span>
        ),
      sort: (site) => site.address ?? '',
      editor: {
        kind: 'text',
        value: (site) => site.address ?? '',
        // Emptied, the obra goes back to having no address.
        onCommit: (site, address) =>
          save({ id: site.id, address: address === '' ? null : address }),
        optional: true,
        maxLength: 300,
        placeholder: 'Calle, número y colonia',
      },
      editable: (site) => site.active,
    },
    {
      key: 'supervisor',
      label: 'Residente',
      icon: <HardHat aria-hidden />,
      width: 240,
      cell: (site) =>
        site.supervisor?.name ?? <span className="text-muted-foreground">Sin residente</span>,
      sort: (site) => site.supervisor?.name ?? '',
      editor: {
        kind: 'select',
        value: (site) => site.supervisor?.id ?? NO_SUPERVISOR,
        options: [
          ...supervisors.map((supervisor) => ({ value: supervisor.id, label: supervisor.name })),
          { value: NO_SUPERVISOR, label: 'Sin residente' },
        ],
        onSelect: (site, value) =>
          save({ id: site.id, supervisorId: value === NO_SUPERVISOR ? null : value }),
      },
      editable: (site) => site.active,
    },
    {
      key: 'captura',
      label: 'Captura',
      icon: <DeviceMobile aria-hidden />,
      width: 200,
      // Sprint 3B: paper sites get the default days; phone sites fill from signatures.
      cell: (site) => (site.signatureCapture ? 'Celular con firma' : 'Papel'),
      sort: (site) => (site.signatureCapture ? 1 : 0),
      editor: {
        kind: 'select',
        value: (site) => (site.signatureCapture ? 'phone' : 'paper'),
        options: [
          { value: 'paper', label: 'Papel' },
          { value: 'phone', label: 'Celular con firma' },
        ],
        onSelect: (site, value) => save({ id: site.id, signatureCapture: value === 'phone' }),
      },
      editable: (site) => site.active,
    },
    {
      key: 'estado',
      label: 'Estado',
      icon: <CircleHalf aria-hidden />,
      width: 160,
      cell: (site) => (
        <StatusPill tone={site.active ? 'success' : 'neutral'}>
          {site.active ? 'Activa' : 'De baja'}
        </StatusPill>
      ),
      sort: (site) => (site.active ? 1 : 0),
      editor: {
        kind: 'select',
        value: (site) => (site.active ? 'active' : 'inactive'),
        options: [
          { value: 'active', label: <StatusPill tone="success">Activa</StatusPill> },
          { value: 'inactive', label: <StatusPill tone="neutral">De baja</StatusPill> },
        ],
        onSelect: (site, value) => save({ id: site.id, active: value === 'active' }),
      },
    },
  ];

  return (
    <CatalogPageShell>
      <RecordTable<Site>
        filterItems={{ activas: 'Activas', todas: 'Todas', baja: 'De baja' }}
        matchesFilter={(site, filter) =>
          filter === 'todas' ? true : filter === 'baja' ? !site.active : site.active
        }
        matchesSearch={(site, query) =>
          `${site.name} ${site.address ?? ''} ${site.supervisor?.name ?? ''}`
            .toLowerCase()
            .includes(query.toLowerCase())
        }
        searchPlaceholder="Buscar una obra…"
        primaryHeader="Obra"
        primaryIcon={<Buildings aria-hidden />}
        primaryCell={(site) => (
          <span className="flex items-center gap-2">
            <EntityAvatar seed={site.id} kind="site" size="sm" className="shrink-0" />
            <span className="truncate">{site.name}</span>
          </span>
        )}
        primarySort={(site) => site.name}
        primaryEditor={{
          kind: 'text',
          value: (site) => site.name,
          prefix: (site) => (
            <EntityAvatar seed={site.id} kind="site" size="sm" className="shrink-0" />
          ),
          onCommit: (site, name) => save({ id: site.id, name }),
        }}
        columns={columns}
        rows={sites ?? []}
        loading={isPending}
        getRowId={(site) => site.id}
        isRowCancelled={(site) => !site.active}
        entityPlural="obras"
        emptyDescription="Da de alta la primera obra para capturar su asistencia y su nómina."
        rowActions={(site) => (
          <DropdownMenuItem
            onClick={() => void save({ id: site.id, active: !site.active }).catch(() => undefined)}
          >
            {site.active ? 'Dar de baja' : 'Reactivar'}
          </DropdownMenuItem>
        )}
        actions={
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus aria-hidden />
            Nueva obra
          </Button>
        }
      />

      <NewSiteDialog open={creating} onOpenChange={setCreating} />
    </CatalogPageShell>
  );
}
