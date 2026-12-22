import type { ReactNode } from 'react';
import { useParams } from 'react-router';
import { Printer, Signature } from '@phosphor-icons/react';
import {
  Alert,
  AlertDescription,
  Button,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from 'rgf-ds';
import {
  formatCents,
  formatCentsAsPesos,
  formatDayValue,
  formatWeekRange,
  formatWeekday,
} from '@/lib/format';
import { REPORTS, isReportType, useWeekReport, type Report, type ReportOf } from './use-reports';

const generated = new Intl.DateTimeFormat('es-MX', {
  dateStyle: 'long',
  timeStyle: 'short',
  timeZone: 'America/Mexico_City',
});

const AGREEMENT_STATUS = {
  pending: 'Pendiente',
  approved: 'Autorizado',
  rejected: 'Rechazado',
} as const;
const PAYMENT = {
  cash_reimbursement: 'Reembolso',
  fuel_voucher: 'Vale de gasolina',
  company_paid: 'Empresa',
} as Record<string, string>;
const CATEGORY = {
  material: 'Material',
  tool: 'Herramienta',
  water_truck: 'Pipa de agua',
  cleaning: 'Limpieza',
  fuel: 'Gasolina',
  freight: 'Flete',
  repair: 'Reparación',
  other: 'Otro',
} as Record<string, string>;

const signed = (cents: number) => (cents === 0 ? '—' : formatCents(cents));
const day = (value: number | null) => (value === null ? '' : formatDayValue(value));
const dayHeader = (date: string) =>
  `${formatWeekday(date).replace('.', '')} ${Number(date.slice(8))}`;

/**
 * Sprint 6: one report of a week, laid out for letter paper. It opens in its own tab, outside the
 * app's frame, so what prints is the report and nothing else. Every page says the week, when it was
 * generated and whether the figures are preliminary or the closed ones.
 */
export function PrintPage() {
  const { id = '', type } = useParams();
  if (!isReportType(type)) {
    return (
      <Alert variant="destructive" className="m-8 max-w-xl">
        <AlertDescription>Ese reporte no existe.</AlertDescription>
      </Alert>
    );
  }
  return <PrintReport weekId={id} type={type} />;
}

function PrintReport({ weekId, type }: { weekId: string; type: Report['type'] }) {
  const { data: report, isPending, isError } = useWeekReport(weekId, type);
  const meta = REPORTS.find((candidate) => candidate.type === type)!;

  if (isPending) return <Spinner className="m-8 size-4" aria-label="Cargando…" />;
  if (isError || !report) {
    return (
      <Alert variant="destructive" className="m-8 max-w-xl">
        <AlertDescription>No pudimos generar el reporte.</AlertDescription>
      </Alert>
    );
  }

  const closed = report.source === 'closure';
  return (
    <div className="mx-auto max-w-[8.5in] bg-background p-8 text-sm text-foreground print:max-w-none print:p-0 print:text-[10px]">
      {/* Letter paper, the size Normis prints on. */}
      <style>{'@page { size: letter; margin: 12mm; }'}</style>

      <div className="mb-6 flex items-center justify-between gap-4 print:hidden">
        <p className="text-muted-foreground">
          Para el PDF, elige “Guardar como PDF” en el diálogo de impresión.
        </p>
        <Button onClick={() => window.print()}>
          <Printer aria-hidden />
          Imprimir o guardar PDF
        </Button>
      </div>

      <header className="mb-4 flex items-start justify-between gap-4 border-b pb-3">
        <div>
          <h1 className="text-xl font-semibold print:text-base">{meta.title}</h1>
          <p>{formatWeekRange(report.week.startsOn)}</p>
          <p className="text-muted-foreground">
            Generado el {generated.format(new Date(report.generatedAt))}
          </p>
        </div>
        <p
          className={`rounded border px-2 py-1 text-base font-semibold tracking-wide uppercase ${closed ? '' : 'border-dashed text-muted-foreground'}`}
        >
          {closed ? 'Cerrada' : 'Preliminar'}
        </p>
      </header>

      {report.type === 'summary' ? <SummaryReport report={report} /> : null}
      {report.type === 'site-payroll' ? <SitePayrollReport report={report} /> : null}
      {report.type === 'envelopes' ? <EnvelopesReport report={report} /> : null}
      {report.type === 'attendance' ? <AttendanceReport report={report} /> : null}
    </div>
  );
}

function Section({
  title,
  first,
  children,
}: {
  title: string;
  first?: boolean;
  children: ReactNode;
}) {
  return (
    <section className={`mb-6 flex flex-col gap-2 ${first ? '' : 'print:break-before-page'}`}>
      <h2 className="text-base font-semibold print:text-sm">{title}</h2>
      {children}
    </section>
  );
}

const money = 'text-right tabular-nums';

// ------------------------------------------------------------------ summary

function SummaryReport({ report }: { report: ReportOf<'summary'> }) {
  return (
    <>
      <Section title="Resumen general" first>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Residente</TableHead>
              <TableHead className="text-right">Total</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {report.supervisors.map((group) => (
              <TableRow key={group.supervisorId ?? 'none'}>
                <TableCell>{group.supervisorName ?? 'Sin residente'}</TableCell>
                <TableCell className={money}>{formatCents(group.totalCents)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell>Total</TableCell>
              <TableCell className={money}>{formatCents(report.totalCents)}</TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </Section>

      {report.supervisors.map((group) => (
        <Section
          key={group.supervisorId ?? 'none'}
          title={`Resumen · ${group.supervisorName ?? 'Sin residente'}`}
        >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16">Número</TableHead>
                <TableHead>Obra</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {group.sites.map((site) => (
                <TableRow key={site.siteId ?? 'none'}>
                  <TableCell className="tabular-nums">{site.number}</TableCell>
                  <TableCell>{site.siteName ?? 'Ajustes sin obra'}</TableCell>
                  <TableCell className={money}>{formatCents(site.costCents)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell />
                <TableCell>Total obras</TableCell>
                <TableCell className={money}>{formatCents(group.sitesCents)}</TableCell>
              </TableRow>
            </TableFooter>
          </Table>

          {group.agreements.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Acuerdo</TableHead>
                  <TableHead>Para quién</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Monto</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {group.agreements.map((agreement) => (
                  <TableRow
                    key={agreement.agreementId}
                    className={
                      agreement.status === 'approved' ? undefined : 'text-muted-foreground'
                    }
                  >
                    <TableCell>{agreement.description}</TableCell>
                    <TableCell>{agreement.beneficiary ?? '—'}</TableCell>
                    <TableCell>{AGREEMENT_STATUS[agreement.status]}</TableCell>
                    <TableCell className={money}>{formatCents(agreement.amountCents)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell colSpan={3}>Acuerdos autorizados</TableCell>
                  <TableCell className={money}>
                    {formatCents(group.approvedAgreementsCents)}
                  </TableCell>
                </TableRow>
              </TableFooter>
            </Table>
          ) : null}

          <p className="flex justify-between border-t pt-2 text-base font-semibold print:text-sm">
            <span>Total general</span>
            <span className="tabular-nums">{formatCents(group.totalCents)}</span>
          </p>
        </Section>
      ))}
    </>
  );
}

// ------------------------------------------------------------------ payroll per site

function SitePayrollReport({ report }: { report: ReportOf<'site-payroll'> }) {
  return (
    <>
      {report.sites.map((site, index) => (
        <Section
          key={site.siteId ?? 'none'}
          first={index === 0}
          title={`${site.siteName ?? 'Ajustes sin obra'}${site.supervisorName ? ` · ${site.supervisorName}` : ''}`}
        >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Persona</TableHead>
                <TableHead>Puesto</TableHead>
                {report.dates.map((date) => (
                  <TableHead key={date} className="text-center capitalize">
                    {dayHeader(date)}
                  </TableHead>
                ))}
                <TableHead className="text-right">Días</TableHead>
                <TableHead className="text-right">Sueldo</TableHead>
                <TableHead className="text-right">Extra</TableHead>
                <TableHead className="text-right">Conceptos</TableHead>
                <TableHead className="text-right">Ajustes</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {site.rows.map((row) => (
                <TableRow key={`${row.workerName}|${row.position}`}>
                  <TableCell>{row.workerName}</TableCell>
                  <TableCell>{row.position}</TableCell>
                  {row.days.map((value, dayIndex) => (
                    <TableCell key={report.dates[dayIndex]} className="text-center tabular-nums">
                      {day(value)}
                    </TableCell>
                  ))}
                  <TableCell className={money}>{formatDayValue(row.totalDays)}</TableCell>
                  <TableCell className={money}>
                    {row.weeklyWageCents === null ? 'Sin sueldo' : formatCents(row.wageCents)}
                  </TableCell>
                  <TableCell className={money}>{signed(row.overtimeCents)}</TableCell>
                  <TableCell className={money}>{signed(row.payItemsCents)}</TableCell>
                  <TableCell className={money}>{signed(row.adjustmentsCents)}</TableCell>
                  <TableCell className={money}>{formatCents(row.totalCents)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell colSpan={report.dates.length + 7}>Nómina</TableCell>
                <TableCell className={money}>{formatCents(site.payrollCents)}</TableCell>
              </TableRow>
            </TableFooter>
          </Table>

          {site.expenses.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Folio</TableHead>
                  <TableHead>Gasto</TableHead>
                  <TableHead>Forma de pago</TableHead>
                  <TableHead className="text-right">Monto</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {site.expenses.map((expense) => (
                  <TableRow key={expense.referenceNumber}>
                    <TableCell className="font-mono">{expense.referenceNumber}</TableCell>
                    <TableCell>
                      {CATEGORY[expense.category] ?? expense.category}
                      {expense.description ? ` · ${expense.description}` : ''}
                    </TableCell>
                    <TableCell>{PAYMENT[expense.paymentMethod] ?? expense.paymentMethod}</TableCell>
                    <TableCell className={money}>{formatCents(expense.amountCents)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell colSpan={3}>Gastos</TableCell>
                  <TableCell className={money}>{formatCents(site.expensesCents)}</TableCell>
                </TableRow>
              </TableFooter>
            </Table>
          ) : null}

          <p className="flex justify-between border-t pt-2 font-semibold">
            <span>Total de la obra</span>
            <span className="tabular-nums">{formatCents(site.costCents)}</span>
          </p>
        </Section>
      ))}
    </>
  );
}

// ------------------------------------------------------------------ envelopes

function EnvelopesReport({ report }: { report: ReportOf<'envelopes'> }) {
  const mismatch = report.cashToWithdrawCents !== report.payrollCashToWithdrawCents;
  return (
    <>
      {mismatch ? (
        <Alert variant="destructive" className="mb-4">
          <AlertDescription>
            {`Los sobres suman ${formatCents(report.cashToWithdrawCents)} y la nómina dice ${formatCents(report.payrollCashToWithdrawCents)}. Revisa antes de retirar.`}
          </AlertDescription>
        </Alert>
      ) : null}

      <Section title="Sobres de nómina" first>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Persona</TableHead>
              <TableHead>Obra al cierre</TableHead>
              <TableHead className="text-right">Sobre</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {report.envelopes.map((envelope) => (
              <TableRow key={envelope.workerId}>
                <TableCell>
                  {envelope.workerName}
                  {envelope.alias ? (
                    <span className="text-muted-foreground"> ({envelope.alias})</span>
                  ) : null}
                </TableCell>
                <TableCell>{envelope.siteName ?? '—'}</TableCell>
                <TableCell className={money}>
                  {formatCentsAsPesos(envelope.envelopeCents)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell colSpan={2}>{`${report.envelopes.length} sobres`}</TableCell>
              <TableCell className={money}>{formatCentsAsPesos(report.envelopesCents)}</TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </Section>

      {report.reimbursements.length > 0 ? (
        <section className="mb-6 flex flex-col gap-2">
          <h2 className="text-base font-semibold print:text-sm">Reembolsos (sobre aparte)</h2>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Quién pagó</TableHead>
                <TableHead className="text-right">Gastos</TableHead>
                <TableHead className="text-right">Monto</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {report.reimbursements.map((reimbursement) => (
                <TableRow key={reimbursement.paidBy}>
                  <TableCell>{reimbursement.paidBy}</TableCell>
                  <TableCell className={money}>{reimbursement.expenses}</TableCell>
                  <TableCell className={money}>{formatCents(reimbursement.amountCents)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell colSpan={2}>Reembolsos</TableCell>
                <TableCell className={money}>{formatCents(report.reimbursementsCents)}</TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        </section>
      ) : null}

      <p className="flex justify-between border-t-2 pt-3 text-lg font-semibold print:text-base">
        <span>Efectivo a retirar</span>
        <span className="tabular-nums">{formatCents(report.cashToWithdrawCents)}</span>
      </p>
    </>
  );
}

// ------------------------------------------------------------------ attendance

function AttendanceReport({ report }: { report: ReportOf<'attendance'> }) {
  return (
    <>
      {report.sites.map((site, index) => (
        <Section
          key={site.siteId}
          first={index === 0}
          title={`${site.siteName}${site.supervisorName ? ` · ${site.supervisorName}` : ''}`}
        >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Persona</TableHead>
                {report.dates.map((date) => (
                  <TableHead key={date} className="text-center capitalize">
                    {dayHeader(date)}
                  </TableHead>
                ))}
                <TableHead className="text-right">Días</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {site.rows.map((row) => (
                <TableRow key={`${row.workerName}|${row.position}`}>
                  <TableCell>
                    {row.workerName}
                    <span className="block text-xs text-muted-foreground print:text-[9px]">
                      {row.position}
                    </span>
                  </TableCell>
                  {row.days.map((cell, dayIndex) => (
                    <TableCell
                      key={report.dates[dayIndex]}
                      className="text-center align-top tabular-nums"
                    >
                      <span className="inline-flex items-center gap-0.5 font-medium">
                        {day(cell.value)}
                        {cell.signed ? <Signature aria-label="Firmado" className="size-3" /> : null}
                      </span>
                      {cell.punchIn || cell.punchOut ? (
                        <span className="block text-xs text-muted-foreground print:text-[9px]">
                          {`${cell.punchIn ?? '—'}–${cell.punchOut ?? '—'}`}
                        </span>
                      ) : null}
                    </TableCell>
                  ))}
                  <TableCell className={money}>{formatDayValue(row.totalDays)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {site.transfers.length > 0 ? (
            <div className="flex flex-col gap-1">
              <h3 className="font-medium">Movimientos</h3>
              <ul className="list-disc pl-5">
                {site.transfers.map((transfer) => (
                  <li key={`${transfer.date}|${transfer.workerName}|${transfer.toSiteName}`}>
                    {`${dayHeader(transfer.date)}: ${transfer.workerName} (${transfer.position}) de ${transfer.fromSiteName ?? '—'} a ${transfer.toSiteName}`}
                    {transfer.reason ? ` · ${transfer.reason}` : ''}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <p className="text-xs text-muted-foreground">
            <Signature aria-hidden className="inline size-3" /> firmado en el celular · horas de
            entrada y salida en hora del centro de México.
          </p>
        </Section>
      ))}
    </>
  );
}
