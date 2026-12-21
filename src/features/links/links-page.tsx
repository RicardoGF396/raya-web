import { useState } from 'react';
import { Plus } from '@phosphor-icons/react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Badge,
  Button,
  DataTableShell,
  DropdownMenuItem,
  Spinner,
  toast,
  type DataColumn,
} from 'rgf-ds';
import { CatalogPageShell } from '@/features/catalog/catalog-shell';
import { formatClock, formatShortDate } from '@/lib/format';
import { NewLinkDialog } from './new-link-dialog';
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
  const { data: links, isPending } = useAccessLinks();
  const deactivate = useDeactivateAccessLink();

  const columns: DataColumn<AccessLink>[] = [
    { key: 'rol', label: 'Rol', cell: (link) => ROLE_LABEL[link.role], sort: (link) => link.role },
    {
      key: 'obras',
      label: 'Obras',
      cell: (link) => link.sites.map((site) => site.name).join(', '),
      sort: (link) => link.sites[0]?.name ?? '',
    },
    { key: 'uso', label: 'Último uso', cell: lastUsed, sort: (link) => link.lastUsedAt ?? '' },
    {
      key: 'estado',
      label: 'Estado',
      cell: (link) => <Badge variant={link.active ? 'default' : 'secondary'}>{link.active ? 'Activo' : 'Desactivado'}</Badge>,
      sort: (link) => (link.active ? 1 : 0),
    },
  ];

  return (
    <CatalogPageShell
      title="Links"
      description="Links de captura en obra. Cada uno abre la lista del día en el celular, sin contraseña."
      actions={
        <Button size="sm" onClick={() => setCreating(true)}>
          <Plus aria-hidden />
          Nuevo link
        </Button>
      }
    >
      {isPending ? (
        <Spinner className="size-4" aria-label="Cargando…" />
      ) : (
        <DataTableShell<AccessLink>
          metrics={[]}
          hidePeriodFilter
          filterItems={{ activos: 'Activos', todos: 'Todos', desactivados: 'Desactivados' }}
          matchesFilter={(link, filter) =>
            filter === 'todos' ? true : filter === 'desactivados' ? !link.active : link.active
          }
          matchesSearch={(link, query) =>
            `${link.holderName} ${link.sites.map((site) => site.name).join(' ')}`.toLowerCase().includes(query.toLowerCase())
          }
          searchPlaceholder="Buscar por persona u obra…"
          primaryHeader="Persona"
          primaryCell={(link) => link.holderName}
          primarySort={(link) => link.holderName}
          columns={columns}
          rows={links ?? []}
          getRowId={(link) => link.id}
          isRowCancelled={(link) => !link.active}
          entityPlural="links"
          rowActions={(link) =>
            link.active ? (
              <DropdownMenuItem variant="destructive" onClick={() => setDeactivating(link)}>
                Desactivar
              </DropdownMenuItem>
            ) : null
          }
        />
      )}

      <NewLinkDialog open={creating} onOpenChange={setCreating} />

      <AlertDialog open={deactivating !== null} onOpenChange={(open) => !open && setDeactivating(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Desactivar el link de {deactivating?.holderName}?</AlertDialogTitle>
            <AlertDialogDescription>
              Deja de funcionar de inmediato, también si alguien lo tiene abierto. Las firmas que ya se
              hicieron con él se conservan. No se puede volver a activar: si hace falta, se crea otro.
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
