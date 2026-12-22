import { useState } from 'react';
import { Link } from 'react-router';
import { DownloadSimple, Printer } from '@phosphor-icons/react';
import { Button, Card, CardDescription, CardHeader, CardTitle, Spinner, toast } from 'rgf-ds';
import { useSelectedWeek } from '@/features/weeks/use-selected-week';
import { WeekPicker } from '@/features/weeks/week-picker';
import { WeekStatusBadge } from '@/features/weeks/week-status-badge';
import { requestErrorMessage } from '@/lib/request-error';
import { REPORTS, downloadWeekExcel } from './use-reports';

/**
 * Sprint 6: the week's printouts and its Excel. Each report opens in its own tab, laid out for
 * letter paper, ready for "Guardar como PDF".
 */
export function ReportsPage() {
  const { weeks, selected, select, isPending } = useSelectedWeek();
  const [downloading, setDownloading] = useState(false);

  const download = async () => {
    if (!selected) return;
    setDownloading(true);
    try {
      await downloadWeekExcel(selected.week.id, selected.week.startsOn);
    } catch (error) {
      toast.error(requestErrorMessage(error));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Resumen</h1>
        <p className="text-sm text-muted-foreground">
          Los reportes de la semana para imprimir o guardar como PDF, y el Excel con el formato de
          siempre.
        </p>
      </header>

      {isPending ? (
        <Spinner className="size-4" aria-label="Cargando…" />
      ) : !selected ? (
        <p className="text-sm text-muted-foreground">Todavía no hay semanas.</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <WeekPicker weeks={weeks} selected={selected} onSelect={select} />
              <WeekStatusBadge status={selected.week.status} />
            </div>
            <Button variant="outline" onClick={download} disabled={downloading}>
              <DownloadSimple aria-hidden />
              {downloading ? 'Preparando…' : 'Descargar Excel'}
            </Button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {REPORTS.map((report) => (
              <Link
                key={report.type}
                to={`/imprimir/${selected.week.id}/${report.type}`}
                target="_blank"
                rel="noopener"
                className="rounded-xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                <Card className="h-full transition-colors hover:bg-muted/50">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Printer aria-hidden className="size-4 text-muted-foreground" />
                      {report.title}
                    </CardTitle>
                    <CardDescription>{report.description}</CardDescription>
                  </CardHeader>
                </Card>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
