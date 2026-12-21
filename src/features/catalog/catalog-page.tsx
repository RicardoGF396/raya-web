import { useState } from 'react';
import { Plus } from 'lucide-react';
import {
  Badge,
  Button,
  Checkbox,
  Field,
  FieldLabel,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from 'rgf-ds';
import { useSetSupervisorActive, useSites, useSupervisors, useUpdateSite } from './use-catalog';
import { NewSiteDialog, NewSupervisorDialog, NewWorkerDialog } from './catalog-dialogs';

/**
 * The lists everything else picks from. Nothing here is deleted: a baja deactivates, because old
 * weeks still have to be readable (BR-16).
 */
export function CatalogPage() {
  const [includeInactive, setIncludeInactive] = useState(false);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 p-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Catálogos</h1>
      </header>

      <Field orientation="horizontal">
        <Checkbox
          id="include-inactive"
          checked={includeInactive}
          onCheckedChange={(checked) => setIncludeInactive(checked === true)}
        />
        <FieldLabel htmlFor="include-inactive">Ver los dados de baja</FieldLabel>
      </Field>

      <Tabs defaultValue="sites">
        <TabsList>
          <TabsTrigger value="sites">Obras</TabsTrigger>
          <TabsTrigger value="supervisors">Residentes</TabsTrigger>
          <TabsTrigger value="workers">Trabajadores</TabsTrigger>
        </TabsList>

        <TabsContent value="sites">
          <SitesTab includeInactive={includeInactive} />
        </TabsContent>
        <TabsContent value="supervisors">
          <SupervisorsTab includeInactive={includeInactive} />
        </TabsContent>
        <TabsContent value="workers">
          <WorkersTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function SitesTab({ includeInactive }: { includeInactive: boolean }) {
  const { data: sites, isPending } = useSites(includeInactive);
  const updateSite = useUpdateSite();
  const [creating, setCreating] = useState(false);

  if (isPending) return <Spinner className="size-4" aria-hidden />;

  return (
    <div className="flex flex-col gap-4 pt-4">
      <div>
        <Button size="sm" onClick={() => setCreating(true)}>
          <Plus aria-hidden />Nueva obra</Button>
      </div>

      {sites && sites.length > 0 ? (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nombre</TableHead>
              <TableHead>Residente</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sites.map((site) => (
              <TableRow key={site.id}>
                <TableCell className="font-medium">{site.name}</TableCell>
                <TableCell>{site.supervisor?.name ?? 'Sin residente'}</TableCell>
                <TableCell>
                  <Badge variant={site.active ? 'default' : 'secondary'}>
                    {site.active ? 'Activa' : 'De baja'}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={updateSite.isPending}
                    onClick={() => updateSite.mutate({ id: site.id, active: !site.active })}
                  >
                    {site.active ? 'Dar de baja' : 'Reactivar'}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <p className="text-sm text-muted-foreground">Todavía no hay obras.</p>
      )}

      <NewSiteDialog open={creating} onOpenChange={setCreating} />
    </div>
  );
}

function SupervisorsTab({ includeInactive }: { includeInactive: boolean }) {
  const { data: supervisors, isPending } = useSupervisors(includeInactive);
  const setActive = useSetSupervisorActive();
  const [creating, setCreating] = useState(false);

  if (isPending) return <Spinner className="size-4" aria-hidden />;

  return (
    <div className="flex flex-col gap-4 pt-4">
      <div>
        <Button size="sm" onClick={() => setCreating(true)}>
          <Plus aria-hidden />Nuevo residente</Button>
      </div>

      {supervisors && supervisors.length > 0 ? (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nombre</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {supervisors.map((supervisor) => (
              <TableRow key={supervisor.id}>
                <TableCell className="font-medium">{supervisor.name}</TableCell>
                <TableCell>
                  <Badge variant={supervisor.active ? 'default' : 'secondary'}>
                    {supervisor.active ? 'Activo' : 'De baja'}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={setActive.isPending}
                    onClick={() =>
                      setActive.mutate({ id: supervisor.id, active: !supervisor.active })
                    }
                  >
                    {supervisor.active ? 'Dar de baja' : 'Reactivar'}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <p className="text-sm text-muted-foreground">Todavía no hay residentes.</p>
      )}

      <NewSupervisorDialog open={creating} onOpenChange={setCreating} />
    </div>
  );
}

/**
 * Workers are found by searching, not by scrolling six hundred rows, so this tab is the alta and
 * the search page is the list.
 */
function WorkersTab() {
  const [creating, setCreating] = useState(false);

  return (
    <div className="flex flex-col gap-4 pt-4">
      <Button size="sm" className="self-start" onClick={() => setCreating(true)}>
        <Plus aria-hidden />Nuevo trabajador</Button>
      <p className="text-sm text-muted-foreground">Escribe al menos dos letras. No hacen falta acentos.</p>
      <NewWorkerDialog open={creating} onOpenChange={setCreating} />
    </div>
  );
}
