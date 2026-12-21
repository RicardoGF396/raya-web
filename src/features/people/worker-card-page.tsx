import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft, ArrowRightLeft, BadgeDollarSign, FileCheck2, FileX2 } from 'lucide-react';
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
import { t } from '@/i18n';

/** Everything known about one person: what they are paid, and where they have been. */
export function WorkerCardPage() {
  const { id } = useParams<{ id: string }>();
  const { data: worker, isPending, isError, error } = useWorkerCard(id);

  if (isPending) {
    return (
      <div className="flex items-center gap-2 p-6 text-sm text-muted-foreground">
        <Spinner className="size-4" aria-hidden />
        {t('search.searching')}
      </div>
    );
  }

  if (isError || !worker) {
    return (
      <div className="flex flex-col items-start gap-4 p-6">
        <p className="text-sm text-destructive" role="alert">
          {error instanceof Error ? error.message : t('worker.notFound')}
        </p>
        <Button variant="outline" render={<Link to="/buscar" />}>
          <ArrowLeft aria-hidden />
          {t('worker.back')}
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 p-6">
      <div>
        <Button variant="ghost" size="sm" render={<Link to="/buscar" />}>
          <ArrowLeft aria-hidden />
          {t('worker.back')}
        </Button>
      </div>

      <header className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{worker.fullName}</h1>
        {worker.alias ? <Badge variant="outline">{worker.alias}</Badge> : null}
        {!worker.active ? <Badge variant="secondary">{t('search.inactive')}</Badge> : null}
        <Badge variant={worker.contractReceived ? 'default' : 'secondary'} className="gap-1">
          {worker.contractReceived ? <FileCheck2 aria-hidden /> : <FileX2 aria-hidden />}
          {worker.contractReceived ? t('worker.contractReceived') : t('worker.contractMissing')}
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
          {payLine.currentSite?.name ?? t('search.noSite')} ·{' '}
          {payLine.supervisorName ?? t('search.noSupervisor')}
        </CardDescription>
        <div className="flex flex-wrap items-center gap-2 pt-2">
          <Button size="sm" variant="outline" onClick={() => setMoving(true)}>
            <ArrowRightLeft aria-hidden />
            {t('worker.move')}
          </Button>
          <Button size="sm" variant="outline" onClick={() => setChangingWage(true)}>
            <BadgeDollarSign aria-hidden />
            {t('worker.changeWage')}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-6">
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">{t('worker.currentWage')}</h3>
          <p className="text-xl font-semibold tabular-nums">
            {currentWage ? formatCents(currentWage.amountCents) : t('worker.noWages')}
          </p>
        </section>

        <Separator />
        <WeekStrip payLineId={payLine.id} />

        <Separator />
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">{t('worker.wageHistory')}</h3>
          {payLine.wageHistory.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('worker.noWages')}</p>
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
          <h3 className="text-sm font-medium">{t('worker.transfers')}</h3>
          {payLine.transfers.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('worker.noTransfers')}</p>
          ) : (
            <ul className="flex flex-col gap-1 text-sm">
              {payLine.transfers.map((transfer) => (
                <li key={transfer.id} className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-muted-foreground tabular-nums">
                    {formatShortDate(transfer.effectiveDate)}
                  </span>
                  <span>
                    {transfer.fromSiteName ?? t('search.noSite')} → {transfer.toSiteName}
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
      <h3 className="text-sm font-medium">{t('worker.week')}</h3>
      {isPending || !days ? (
        <Spinner className="size-4" aria-hidden />
      ) : (
        <ol className="grid grid-cols-7 gap-1">
          {days.map((day) => (
            <li
              key={day.date}
              className="flex flex-col gap-1 rounded-md border p-2 text-center"
              title={`${formatShortDate(day.date)} · ${day.siteName ?? t('search.noSite')}`}
            >
              <span className="text-xs text-muted-foreground">
                {WEEKDAY_LABELS[day.dayIndex]}
              </span>
              <span className="truncate text-xs" aria-label={day.siteName ?? t('search.noSite')}>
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
        {t('worker.fromWeek', { date: formatShortDate(wage.weekStartsOn) })}
      </span>
      <span className="text-muted-foreground">
        · {t('worker.authorizedBy', { name: wage.authorizedBy })}
      </span>
      {wage.revision > 1 ? (
        <Badge variant="outline">{t('worker.revision', { n: wage.revision })}</Badge>
      ) : null}
      {!wage.inForce ? <Badge variant="secondary">{t('worker.replaced')}</Badge> : null}
      {wage.reason ? <span className="text-muted-foreground">· {wage.reason}</span> : null}
    </li>
  );
}
