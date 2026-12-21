import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { ArrowLeft, ArrowsLeftRight, CurrencyDollar, FileText, FileX } from '@phosphor-icons/react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Separator,
  Spinner,
} from 'rgf-ds';
import { usePayLineWeek, useWorkerCard, type WageEntry, type WorkerCard } from './use-people';
import { TransferDialog } from './transfer-dialog';
import { WageDialog } from './wage-dialog';
import { formatCents, formatShortDate } from '@/lib/format';
import { WEEKDAY_LABELS, mondayOf } from '@/lib/week';

/** Everything known about one person: what they are paid, and where they have been. */
export function WorkerCardPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: worker, isPending, isError, error } = useWorkerCard(id);

  if (isPending) {
    return (
      <div className="flex items-center gap-2 p-6 text-sm text-muted-foreground">
        <Spinner className="size-4" aria-hidden />Buscando…</div>
    );
  }

  if (isError || !worker) {
    return (
      <div className="flex flex-col items-start gap-4 p-6">
        <p className="text-sm text-destructive" role="alert">
          {error instanceof Error ? error.message : 'No encontramos a esa persona.'}
        </p>
        <Button variant="outline" onClick={() => void navigate(-1)}>
          <ArrowLeft aria-hidden />Volver</Button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 p-6">
      <div>
        <Button variant="ghost" size="sm" onClick={() => void navigate(-1)}>
          <ArrowLeft aria-hidden />Volver</Button>
      </div>

      <header className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{worker.fullName}</h1>
        {worker.alias ? <Badge variant="outline">{worker.alias}</Badge> : null}
        {!worker.active ? <Badge variant="secondary">Dado de baja</Badge> : null}
        <Badge variant={worker.contractReceived ? 'default' : 'secondary'} className="gap-1">
          {worker.contractReceived ? <FileText aria-hidden /> : <FileX aria-hidden />}
          {worker.contractReceived ? 'Contrato recibido' : 'Falta el contrato'}
        </Badge>
      </header>

      {worker.payLines.map((payLine) => (
        <PayLineCard key={payLine.id} worker={worker} payLine={payLine} />
      ))}
    </div>
  );
}

type PayLine = WorkerCard['payLines'][number];

function PayLineCard({ worker, payLine }: { worker: WorkerCard; payLine: PayLine }) {
  const [moving, setMoving] = useState(false);
  const [changingWage, setChangingWage] = useState(false);
  const currentWage = payLine.wageHistory.find((wage) => wage.inForce) ?? null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{payLine.position}</CardTitle>
        <CardDescription>
          {payLine.currentSite?.name ?? 'Sin obra'} ·{' '}
          {payLine.supervisorName ?? 'Sin residente'}
        </CardDescription>
        <div className="flex flex-wrap items-center gap-2 pt-2">
          <Button size="sm" variant="outline" onClick={() => setMoving(true)}>
            <ArrowsLeftRight aria-hidden />Mover de obra</Button>
          <Button size="sm" variant="outline" onClick={() => setChangingWage(true)}>
            <CurrencyDollar aria-hidden />Cambiar sueldo</Button>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-6">
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">Sueldo actual</h3>
          <p className="text-xl font-semibold tabular-nums">
            {currentWage ? formatCents(currentWage.amountCents) : 'Todavía no tiene un sueldo autorizado.'}
          </p>
        </section>

        <Separator />
        <WeekStrip payLineId={payLine.id} />

        <Separator />
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">Historial de sueldos</h3>
          {payLine.wageHistory.length === 0 ? (
            <p className="text-sm text-muted-foreground">Todavía no tiene un sueldo autorizado.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {payLine.wageHistory.map((wage) => (
                <WageRow key={wage.id} wage={wage} />
              ))}
            </ul>
          )}
        </section>

        <Separator />
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">Movimientos entre obras</h3>
          {payLine.transfers.length === 0 ? (
            <p className="text-sm text-muted-foreground">No se ha movido de obra.</p>
          ) : (
            <ul className="flex flex-col gap-1 text-sm">
              {payLine.transfers.map((transfer) => (
                <li key={transfer.id} className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-muted-foreground tabular-nums">
                    {formatShortDate(transfer.effectiveDate)}
                  </span>
                  <span>
                    {transfer.fromSiteName ?? 'Sin obra'} → {transfer.toSiteName}
                  </span>
                  {transfer.reason ? (
                    <span className="text-muted-foreground">· {transfer.reason}</span>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      </CardContent>

      <TransferDialog
        open={moving}
        onOpenChange={setMoving}
        workerId={worker.id}
        workerName={worker.fullName}
        payLineId={payLine.id}
        currentSiteId={payLine.currentSite?.id ?? null}
      />
      <WageDialog
        open={changingWage}
        onOpenChange={setChangingWage}
        workerId={worker.id}
        payLineId={payLine.id}
        currentWageCents={currentWage?.amountCents ?? null}
      />
    </Card>
  );
}

/** Which site each day of this week belongs to — a move splits the week rather than rewriting it. */
function WeekStrip({ payLineId }: { payLineId: string }) {
  const weekStart = mondayOf();
  const { data: days, isPending } = usePayLineWeek(payLineId, weekStart);

  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-medium">La semana</h3>
      {isPending || !days ? (
        <Spinner className="size-4" aria-hidden />
      ) : (
        <ol className="grid grid-cols-7 gap-1">
          {days.map((day) => (
            <li
              key={day.date}
              className="flex flex-col gap-1 rounded-md border p-2 text-center"
              title={`${formatShortDate(day.date)} · ${day.siteName ?? 'Sin obra'}`}
            >
              <span className="text-xs text-muted-foreground">
                {WEEKDAY_LABELS[day.dayIndex]}
              </span>
              <span className="truncate text-xs" aria-label={day.siteName ?? 'Sin obra'}>
                {day.siteName ?? '—'}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function WageRow({ wage }: { wage: WageEntry }) {
  return (
    <li className="flex flex-wrap items-baseline gap-x-2 text-sm">
      <span className={wage.inForce ? 'font-medium tabular-nums' : 'tabular-nums line-through'}>
        {formatCents(wage.amountCents)}
      </span>
      <span className="text-muted-foreground">
        {`Desde la semana del ${formatShortDate(wage.weekStartsOn)}`}
      </span>
      <span className="text-muted-foreground">
        · {`Autorizó ${wage.authorizedBy}`}
      </span>
      {wage.revision > 1 ? (
        <Badge variant="outline">{`Revisión ${wage.revision}`}</Badge>
      ) : null}
      {!wage.inForce ? <Badge variant="secondary">Reemplazado</Badge> : null}
      {wage.reason ? <span className="text-muted-foreground">· {wage.reason}</span> : null}
    </li>
  );
}
