import { Navigate, useParams } from 'react-router';
import {
  ArrowsLeftRight,
  CurrencyDollar,
  FileText,
  FileX,
  UserCircleIcon,
} from '@phosphor-icons/react';
import { Badge, Button, Spinner } from 'rgf-ds';
import { usePayLineWeek, type WageEntry, type WorkerCard } from './use-people';
import { formatCents, formatShortDate } from '@/lib/format';
import { WEEKDAY_LABELS, mondayOf } from '@/lib/week';
import { cn } from '@/lib/cn';
import { EntityAvatar } from '@/components/entity-avatar';

/** Everything known about one person: what they are paid, and where they have been. */
/// Old links to /personas/:id: the ficha is a drawer now, opened over Trabajadores.
export function WorkerCardPage() {
  const { id = '' } = useParams<{ id: string }>();
  return <Navigate to={`/trabajadores?ficha=${encodeURIComponent(id)}`} replace />;
}

/// What a pay line's buttons ask the drawer to show in place of the ficha.
export interface FichaAction {
  kind: 'wage' | 'transfer';
  payLineId: string;
}

/**
 * The ficha itself: who the person is and each of their pay lines. Changing a wage or moving the
 * person is asked of the drawer (`onAction`), which shows the form in place of the ficha.
 */
export function WorkerCardContent({
  worker,
  compact = false,
  onAction,
}: {
  worker: WorkerCard;
  compact?: boolean;
  onAction: (action: FichaAction) => void;
}) {
  return (
    <>
      <header className="flex flex-col">
        <div
          className={cn(
            // `text-primary` is not for text here: the dither paints `currentColor`, so this
            // is what makes the stipple the brand's blue instead of the page's foreground.
            'dither rounded-lg bg-primary/15 text-primary',
            compact ? 'h-24' : 'h-32',
          )}
        />
        <div className={cn('flex flex-col gap-1 px-4', compact ? '-mt-5' : '-mt-6')}>
          <div className="w-fit rounded-full bg-white p-2">
            <EntityAvatar seed={worker.id} kind="person" size="lg" />
          </div>

          <div className="flex flex-col flex-wrap items-start gap-1">
            <div className="flex flex-col">
              <div className="flex items-center flex-wrap gap-2.5">
                <h1
                  className={
                    compact
                      ? 'text-lg font-medium tracking-tight'
                      : 'text-2xl font-medium tracking-tight'
                  }
                >
                  {worker.fullName}
                </h1>
                <Badge
                  variant={worker.contractReceived ? 'default' : 'secondary'}
                  className="gap-1"
                >
                  {worker.contractReceived ? <FileText aria-hidden /> : <FileX aria-hidden />}
                  {worker.contractReceived ? 'Contrato recibido' : 'Falta el contrato'}
                </Badge>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {worker.alias ? <p className="text-slate-600 text-sm">@{worker.alias}</p> : null}
              {!worker.active ? (
                <div className="flex items-center gap-1.5 bg-[#FDF2F1]">
                  <p className="font-medium text-[#EB5558]">Dado de baja</p>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 bg-[#E3F1EB] px-3 py-0.5 rounded-full">
                  <p className="font-medium text-[#10845A] text-xs">Activo</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {worker.payLines.map((payLine) => (
        <PayLineCard key={payLine.id} payLine={payLine} onAction={onAction} />
      ))}
    </>
  );
}

type PayLine = WorkerCard['payLines'][number];

function PayLineCard({
  payLine,
  onAction,
}: {
  payLine: PayLine;
  onAction: (action: FichaAction) => void;
}) {
  const changeWage = () => onAction({ kind: 'wage', payLineId: payLine.id });
  const currentWage = payLine.wageHistory.find((wage) => wage.inForce) ?? null;

  return (
    <div className="bg-[#eaeaeaa4] rounded-xl w-full p-2">
      <div className="bg-white  border border-[#E4E4E4] rounded-lg px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="size-8 bg-primary/15 rounded-full dither" />
          <div className="flex items-center w-full justify-between">
            <div>
              <p className="text-medium text-slate-800 text-base capitalize">{payLine.position}</p>
              <p className="text-slate-600">{payLine.currentSite?.name ?? 'Sin obra'}</p>
            </div>
            <div className="px-2 flex items-center gap-1 py-1 bg-[#F4F4F4] rounded-sm">
              <UserCircleIcon size={17} className="text-slate-500" />
              <p className="text-slate-800">{payLine.supervisorName ?? 'Sin residente'}</p>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2 ml-10">
          <p className="text-sm text-slate-500">Sueldo</p>
          {currentWage ? (
            <p className="text-3xl font-semibold text-slate-700 tabular-nums">
              {formatCents(currentWage.amountCents)}
            </p>
          ) : (
            // No wage yet is a state, not an amount: plain text and the way to fix it, instead of
            // a sentence set in the size of a figure.
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-sm text-muted-foreground">Todavía no tiene un sueldo autorizado.</p>
              <Button size="sm" variant="outline" onClick={changeWage}>
                <CurrencyDollar aria-hidden />
                Autorizar sueldo
              </Button>
            </div>
          )}
        </div>

        <div className="ml-10 mt-6">
          <WeekStrip payLineId={payLine.id} />
        </div>

        {/* With no wage yet the history would only repeat what the Sueldo block just said. */}
        {payLine.wageHistory.length > 0 ? (
          <section className="flex flex-col gap-2 ml-10 mt-4">
            <h3 className="text-sm font-medium">Historial de sueldos</h3>
            {/* No gap between the rows: the rail that joins the dots is drawn by each row down
                to its own bottom edge, so a gap here would cut it into dashes. */}
            <ul className="flex flex-col">
              {payLine.wageHistory.map((wage, index) => (
                <WageRow
                  key={wage.id}
                  wage={wage}
                  // The API returns the history newest week first, highest revision first, so the
                  // wage being paid today is always the first row — and only that one. `inForce`
                  // answers a different question: "no later revision corrected this one", which is
                  // true of the top revision of EVERY week, so keying the dot off it would light
                  // up one per week instead of marking the current wage.
                  current={index === 0}
                  last={index === payLine.wageHistory.length - 1}
                />
              ))}
            </ul>
          </section>
        ) : null}

        <section className="flex flex-col gap-2 mt-6 ml-10">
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

      </div>
      <div className="flex flex-wrap items-center gap-2 w-full justify-end py-2">
        <Button
          size="default"
          variant="outline"
          onClick={() => onAction({ kind: 'transfer', payLineId: payLine.id })}
        >
          <ArrowsLeftRight aria-hidden />
          Mover de obra
        </Button>
        <Button size="default" variant="default" onClick={changeWage}>
          <CurrencyDollar aria-hidden />
          {currentWage ? 'Cambiar sueldo' : 'Autorizar sueldo'}
        </Button>
      </div>
    </div>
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
        <div className="w-full h-32 flex items-center justify-center">
          <Spinner className="size-4" aria-hidden />
        </div>
      ) : (
        <div className="w-full border border-[#E4E4E4] rounded-lg">
          {days.map((day) => (
            <div
              key={day.date}
              className="grid grid-cols-5 px-4 py-1.5 border-b border-[#E4E4E4] last:border-b-0"
            >
              <span className="col-span-1 text-sm text-muted-foreground">
                {WEEKDAY_LABELS[day.dayIndex]}
              </span>
              <span className="col-span-4 truncate text-sm" aria-label={day.siteName ?? 'Sin obra'}>
                {day.siteName ?? '—'}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function WageRow({
  wage,
  current,
  last,
}: {
  wage: WageEntry;
  /// The wage being paid today: the one dot that is not grey.
  current: boolean;
  last: boolean;
}) {
  return (
    <li className="flex items-start gap-2">
      {/* The dot and the rail that runs to the next one. The rail is a flex child with `flex-1`,
          so it takes whatever height the row turns out to be — a row carrying a reason is taller
          than one without, and neither has to be measured. `-mb-1.5` pays back the dot's own
          `mt-1.5`, so the rail meets the next dot instead of stopping short of it. The last row
          has nothing below to join. */}
      <div className="flex shrink-0 flex-col items-center self-stretch">
        <span
          aria-hidden
          className={cn(
            'mt-1.5 size-3 shrink-0 rounded-full border border-2 border-white',
            current ? 'bg-primary' : 'bg-muted-foreground/30',
          )}
        />
        {!last ? <span aria-hidden className="-mb-1.5 w-[2px] flex-1 bg-border" /> : null}
      </div>

      <div className="flex w-full items-start justify-between pb-5">
        <div className="text-base">
          <p className={wage.inForce ? 'font-medium tabular-nums' : 'tabular-nums line-through'}>
            {formatCents(wage.amountCents)}
          </p>
          <div className="flex flex-wrap items-baseline gap-x-2 text-sm">
            <span className="text-muted-foreground">{`Autorizó ${wage.authorizedBy}`}</span>
            {wage.revision > 1 ? <span>{`Revisión ${wage.revision}`}</span> : null}
            {!wage.inForce ? <span>Reemplazado</span> : null}
            {wage.reason ? <span className="text-muted-foreground">· {wage.reason}</span> : null}
          </div>
        </div>
        {/* The date never wraps: a long reason on the left would otherwise break "5 ene" across
            two lines, and the column stops lining up down the list. */}
        <p className="shrink-0 pl-4 whitespace-nowrap text-muted-foreground">
          {formatShortDate(wage.weekStartsOn)}
        </p>
      </div>
    </li>
  );
}

{
  /* <Card>
      <CardHeader>
        <CardTitle>{payLine.position}</CardTitle>
        <CardDescription>
          {payLine.currentSite?.name ?? 'Sin obra'} · {payLine.supervisorName ?? 'Sin residente'}
        </CardDescription>
        <div className="flex flex-wrap items-center gap-2 pt-2">
          <Button size="sm" variant="outline" onClick={() => setMoving(true)}>
            <ArrowsLeftRight aria-hidden />
            Mover de obra
          </Button>
          <Button size="sm" variant="outline" onClick={() => setChangingWage(true)}>
            <CurrencyDollar aria-hidden />
            Cambiar sueldo
          </Button>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-6">
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">Sueldo actual</h3>
          <p className="text-xl font-semibold tabular-nums">
            {currentWage
              ? formatCents(currentWage.amountCents)
              : 'Todavía no tiene un sueldo autorizado.'}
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
    </Card> */
}
