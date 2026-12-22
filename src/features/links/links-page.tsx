import { useState } from 'react';
import {
  Buildings,
  CircleHalf,
  ClockCounterClockwise,
  IdentificationBadge,
  Plus,
  User,
} from '@phosphor-icons/react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  DropdownMenuItem,
  toast,
} from 'rgf-ds';
import { RecordTable, type RecordColumn } from '@/components/record-table/record-table';
import { StatusPill } from '@/components/status-pill';
import { CatalogPageShell } from '@/features/catalog/catalog-shell';
import { formatClock, formatShortDate } from '@/lib/format';
import { NewLinkDialog } from './new-link-dialog';
import { ShowLinkDialog } from './show-link-dialog';
import { useAccessLinks, useDeactivateAccessLink, type AccessLink } from './use-links';

const ROLE_LABEL = { foreman: 'Encargado', supervisor: 'Residente' } as const;

function lastUsed(link: AccessLink): string {
  if (!link.lastUsedAt) return 'Nunca';
  return `${formatShortDate(link.lastUsedAt)} ${formatClock(link.lastUsedAt)}`;
}

/** Sprint 3B: who can capture on site, where, and whether they have used it. */
export function LinksPage() {
  const [creating, setCreating] = useState(false);
  const [deactivating, setDeactivating] = useState<AccessLink | null>(null);
  const [showing, setShowing] = useState<{ link: AccessLink; regenerate: boolean } | null>(null);
  const { data: links, isPending } = useAccessLinks();
  const deactivate = useDeactivateAccessLink();

  const columns: RecordColumn<AccessLink>[] = [
    {
      key: 'rol',
      label: 'Rol',
      icon: <IdentificationBadge aria-hidden />,
      width: 140,
      cell: (link) => ROLE_LABEL[link.role],
      sort: (link) => link.role,
    },
    {
      key: 'obras',
      label: 'Obras',
      icon: <Buildings aria-hidden />,
      width: 260,
      cell: (link) => link.sites.map((site) => site.name).join(', '),
      sort: (link) => link.sites[0]?.name ?? '',
    },
    {
      key: 'uso',
      label: 'Último uso',
      icon: <ClockCounterClockwise aria-hidden />,
      cell: lastUsed,
      sort: (link) => link.lastUsedAt ?? '',
    },
    {
      key: 'estado',
      label: 'Estado',
      icon: <CircleHalf aria-hidden />,
      width: 140,
      cell: (link) => (
        <StatusPill tone={link.active ? 'success' : 'neutral'}>
          {link.active ? 'Activo' : 'Desactivado'}
        </StatusPill>
      ),
      sort: (link) => (link.active ? 1 : 0),
    },
  ];

  return (
    <CatalogPageShell>
      <RecordTable<AccessLink>
        actions={
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus aria-hidden />
            Nuevo link
          </Button>
        }
        metrics={[]}
        hidePeriodFilter
        filterItems={{ activos: 'Activos', todos: 'Todos', desactivados: 'Desactivados' }}
        matchesFilter={(link, filter) =>
          filter === 'todos' ? true : filter === 'desactivados' ? !link.active : link.active
        }
        matchesSearch={(link, query) =>
          `${link.holderName} ${link.sites.map((site) => site.name).join(' ')}`
            .toLowerCase()
            .includes(query.toLowerCase())
        }
        searchPlaceholder="Buscar por persona u obra…"
        primaryHeader="Persona"
        primaryIcon={<User aria-hidden />}
        primaryCell={(link) => link.holderName}
        onPrimaryOpen={(link) => link.active && setShowing({ link, regenerate: false })}
        primarySort={(link) => link.holderName}
        columns={columns}
        rows={links ?? []}
        loading={isPending}
        getRowId={(link) => link.id}
        isRowCancelled={(link) => !link.active}
        entityPlural="links"
        emptyDescription="Crea un link para que el encargado capture la asistencia desde su celular."
        rowActions={(link) =>
          link.active ? (
            <>
              <DropdownMenuItem onClick={() => setShowing({ link, regenerate: false })}>
                Ver link
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setShowing({ link, regenerate: true })}>
                Regenerar link
              </DropdownMenuItem>
              <DropdownMenuItem variant="destructive" onClick={() => setDeactivating(link)}>
                Desactivar
              </DropdownMenuItem>
            </>
          ) : null
        }
      />

      <NewLinkDialog open={creating} onOpenChange={setCreating} />
      <ShowLinkDialog
        link={showing?.link ?? null}
        regenerate={showing?.regenerate}
        onClose={() => setShowing(null)}
      />

      <AlertDialog
        open={deactivating !== null}
        onOpenChange={(open) => !open && setDeactivating(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Desactivar el link de {deactivating?.holderName}?</AlertDialogTitle>
            <AlertDialogDescription>
              Deja de funcionar de inmediato, también si alguien lo tiene abierto. Las firmas que ya
              se hicieron con él se conservan. No se puede volver a activar: si hace falta, se crea
              otro.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deactivate.isPending}
              onClick={() =>
                deactivating &&
                deactivate.mutate(deactivating.id, {
                  onSuccess: (link) => {
                    toast.success(`Link de ${link.holderName} desactivado`);
                    setDeactivating(null);
                  },
                  onError: (error) => toast.error(error.message),
                })
              }
            >
              Desactivar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </CatalogPageShell>
  );
}
