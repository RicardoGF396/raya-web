import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import {
  Briefcase,
  Buildings,
  CircleHalf,
  CurrencyDollar,
  FileText,
  HardHat,
  Plus,
  User,
} from '@phosphor-icons/react';
import { Alert, AlertDescription, Button, DropdownMenuItem, toast } from 'rgf-ds';
import { EntityAvatar } from '@/components/entity-avatar';
import { RecordTable, type RecordColumn } from '@/components/record-table/record-table';
import { WorkerSheet } from '@/features/people/worker-sheet';
import { StatusPill } from '@/components/status-pill';
import { formatCents } from '@/lib/format';
import { requestErrorMessage } from '@/lib/request-error';
import { NewWorkerDialog } from './catalog-dialogs';
import { CatalogPageShell } from './catalog-shell';
import { useSites, useSupervisors, useUpdateWorker } from './use-catalog';
import { useWorkerList, type WorkerListItem, type WorkerListParams } from './use-worker-list';

const PAGE_SIZE = 50;

/// One filter at a time, as on the other tables: a status, or an obra, or a residente.
function paramsFor(
  filter: string,
): Pick<WorkerListParams, 'status' | 'siteId' | 'supervisorId' | 'missingWage'> {
  const base = { status: 'active' as const, missingWage: false };
  if (filter === 'bajas') return { ...base, status: 'inactive' };
  if (filter === 'todos') return { ...base, status: 'all' };
  if (filter === 'sinSueldo') return { ...base, missingWage: true };
  if (filter.startsWith('obra:')) return { ...base, siteId: filter.slice(5) };
  if (filter.startsWith('residente:')) return { ...base, supervisorId: filter.slice(10) };
  return base;
}

const unique = (values: Array<string | null>) => [
  ...new Set(values.filter((value): value is string => value !== null)),
];

/// Typing waits a moment before asking the API, so a name is one request, not one per letter.
function useDebounced(value: string, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

/**
 * The roster as a table. Six hundred people is more than a page should carry, so the API pages
 * and filters it; this page only says which page, which filter and what was typed.
 */
export function WorkersPage() {
  // The open ficha lives in the URL, so a link opens it and the back button closes it.
  const [params, setParams] = useSearchParams();
  const cardId = params.get('ficha');
  const openCard = (id: string) =>
    setParams((current) => {
      const next = new URLSearchParams(current);
      next.set('ficha', id);
      return next;
    });
  const closeCard = () =>
    setParams((current) => {
      const next = new URLSearchParams(current);
      next.delete('ficha');
      return next;
    });
  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('activos');
  const [page, setPage] = useState(1);
  const term = useDebounced(query.trim());

  const { data, isPending, isError, isFetching, isPlaceholderData } = useWorkerList({
    page,
    pageSize: PAGE_SIZE,
    q: term,
    ...paramsFor(filter),
  });
  const { data: sites = [] } = useSites();
  const updateWorker = useUpdateWorker();

  const save = (input: Parameters<typeof updateWorker.mutateAsync>[0]) =>
    updateWorker.mutateAsync(input).catch((error: unknown) => {
      toast.error(requestErrorMessage(error));
      throw error;
    });
  const { data: supervisors = [] } = useSupervisors();

  // A new search or filter starts from the first page.
  const search = (value: string) => {
    setQuery(value);
    setPage(1);
  };
  const choose = (value: string) => {
    setFilter(value);
    setPage(1);
  };

  const filterItems: Record<string, string> = {
    activos: 'Activos',
    sinSueldo: 'Sin sueldo',
    bajas: 'Dados de baja',
    todos: 'Todos',
    ...Object.fromEntries(sites.map((site) => [`obra:${site.id}`, site.name])),
    ...Object.fromEntries(
      supervisors.map((supervisor) => [`residente:${supervisor.id}`, supervisor.name]),
    ),
  };

  const columns: Array<RecordColumn<WorkerListItem>> = [
    {
      key: 'puesto',
      label: 'Puesto',
      icon: <Briefcase aria-hidden />,
      width: 200,
      cell: (worker) => unique(worker.payLines.map((line) => line.position)).join(', ') || '—',
    },
    {
      key: 'obra',
      label: 'Obra',
      icon: <Buildings aria-hidden />,
      width: 220,
      cell: (worker) =>
        unique(worker.payLines.map((line) => line.siteName)).join(', ') || 'Sin obra',
    },
    {
      key: 'residente',
      label: 'Residente',
      icon: <HardHat aria-hidden />,
      width: 200,
      cell: (worker) =>
        unique(worker.payLines.map((line) => line.supervisorName)).join(', ') || '—',
    },
    {
      key: 'sueldo',
      label: 'Sueldo semanal',
      icon: <CurrencyDollar aria-hidden />,
      align: 'right',
      width: 170,
      cell: (worker) =>
        worker.payLines.length === 0 ? (
          '—'
        ) : worker.payLines.some((line) => line.weeklyWageCents === null) ? (
          // BR-06: without an authorized wage the line cannot be paid, and the week cannot close.
          <span className="text-warning">Sin sueldo</span>
        ) : (
          worker.payLines.map((line) => formatCents(line.weeklyWageCents ?? 0)).join(' · ')
        ),
    },
    {
      key: 'contrato',
      label: 'Contrato',
      icon: <FileText aria-hidden />,
      width: 160,
      cell: (worker) => (
        <StatusPill tone={worker.contractReceived ? 'success' : 'warning'}>
          {worker.contractReceived ? 'Recibido' : 'Falta'}
        </StatusPill>
      ),
      editor: {
        kind: 'select',
        value: (worker) => (worker.contractReceived ? 'yes' : 'no'),
        options: [
          { value: 'yes', label: <StatusPill tone="success">Recibido</StatusPill> },
          { value: 'no', label: <StatusPill tone="warning">Falta</StatusPill> },
        ],
        onSelect: (worker, value) =>
          void save({ id: worker.id, contractReceived: value === 'yes' }).catch(() => undefined),
      },
    },
    {
      key: 'estado',
      label: 'Estado',
      icon: <CircleHalf aria-hidden />,
      width: 160,
      cell: (worker) => (
        <StatusPill tone={worker.active ? 'success' : 'neutral'}>
          {worker.active ? 'Activo' : 'Dado de baja'}
        </StatusPill>
      ),
      editor: {
        kind: 'select',
        value: (worker) => (worker.active ? 'active' : 'inactive'),
        options: [
          { value: 'active', label: <StatusPill tone="success">Activo</StatusPill> },
          { value: 'inactive', label: <StatusPill tone="neutral">Dado de baja</StatusPill> },
        ],
        onSelect: (worker, value) =>
          void save({ id: worker.id, active: value === 'active' }).catch(() => undefined),
      },
    },
  ];

  return (
    <CatalogPageShell>
      {isError ? (
        <Alert variant="destructive" className="m-4 w-auto">
          <AlertDescription>
            No pudimos cargar a los trabajadores. Intenta de nuevo.
          </AlertDescription>
        </Alert>
      ) : (
        <RecordTable<WorkerListItem>
          filterItems={filterItems}
          filterGroups={[
            { label: 'Obra', keys: sites.map((site) => `obra:${site.id}`) },
            {
              label: 'Residente',
              keys: supervisors.map((supervisor) => `residente:${supervisor.id}`),
            },
          ]}
          // The API already filtered this page.
          matchesFilter={() => true}
          matchesSearch={() => true}
          search={{ value: query, onChange: search }}
          filter={{ value: filter, onChange: choose }}
          searchPlaceholder="Buscar por nombre…"
          primaryHeader="Persona"
          primaryIcon={<User aria-hidden />}
          primaryCell={(worker) => (
            <span className="flex items-center gap-2">
              <EntityAvatar seed={worker.id} kind="person" size="sm" className="shrink-0" />
              <span className="truncate">{worker.fullName}</span>
              {worker.alias ? (
                <span className="truncate text-xs font-normal text-muted-foreground">
                  {worker.alias}
                </span>
              ) : null}
            </span>
          )}
          columns={columns}
          rows={data?.items ?? []}
          getRowId={(worker) => worker.id}
          isRowCancelled={(worker) => !worker.active && filter !== 'bajas'}
          onPrimaryOpen={(worker) => openCard(worker.id)}
          primaryEditor={{
            kind: 'text',
            value: (worker) => worker.fullName,
            prefix: (worker) => (
              <EntityAvatar seed={worker.id} kind="person" size="sm" className="shrink-0" />
            ),
            onCommit: (worker, fullName) => save({ id: worker.id, fullName }),
          }}
          rowActions={(worker, table) => (
            <>
              <DropdownMenuItem onClick={() => openCard(worker.id)}>Abrir ficha</DropdownMenuItem>
              <DropdownMenuItem onClick={table.editPrimary}>Cambiar nombre</DropdownMenuItem>
              <DropdownMenuItem
                onClick={() =>
                  void save({ id: worker.id, active: !worker.active }).catch(() => undefined)
                }
              >
                {worker.active ? 'Dar de baja' : 'Reactivar'}
              </DropdownMenuItem>
            </>
          )}
          actions={
            <Button size="sm" onClick={() => setCreating(true)}>
              <Plus aria-hidden />
              Nuevo trabajador
            </Button>
          }
          entityPlural="trabajadores"
          emptyDescription="Da de alta a la primera persona para incluirla en la nómina."
          pagination={{ page, pageSize: PAGE_SIZE, total: data?.total ?? 0, onPageChange: setPage }}
          loading={isPending || (isFetching && isPlaceholderData)}
        />
      )}

      <NewWorkerDialog open={creating} onOpenChange={setCreating} />
      <WorkerSheet workerId={cardId} onClose={closeCard} />
    </CatalogPageShell>
  );
}
