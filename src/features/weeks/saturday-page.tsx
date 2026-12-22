import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft, Signature } from '@phosphor-icons/react';
import {
  Alert,
  AlertDescription,
  Button,
  Checkbox,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from 'rgf-ds';
import { PageLoader } from '@/components/page-loader';
import { ApiError } from '@/lib/api-client';
import { formatCents, formatDate, formatDayValue, formatWeekRange } from '@/lib/format';
import { useConfirmSaturday, useSaturdayList, type SaturdayList } from './use-weeks';

/**
 * Monday's list (BR-08). At closing, Saturday was taken as worked. Here Normis marks who did not
 * come; each of them gets the Saturday discounted in the next week. Saving makes the confirmed list
 * exactly what is ticked, so unticking somebody takes their discount back.
 */
export function SaturdayPage() {
  const { id = '' } = useParams();
  const list = useSaturdayList(id);

  if (list.isPending) return <PageLoader />;
  if (list.isError) {
    const notClosed = list.error instanceof ApiError && list.error.code === 'week_not_closed';
    return (
      <Alert variant={notClosed ? 'default' : 'destructive'}>
        <AlertDescription>
          {notClosed
            ? 'El sábado se confirma después de cerrar la semana.'
            : 'No pudimos cargar la lista del sábado.'}
        </AlertDescription>
      </Alert>
    );
  }
  // Keyed by what was saved, so the ticks start over from the server after every save.
  return <SaturdayForm key={list.dataUpdatedAt} list={list.data} />;
}

function SaturdayForm({ list }: { list: SaturdayList }) {
  const confirm = useConfirmSaturday(list.week.id);
  const [absent, setAbsent] = useState(
    () => new Set(list.rows.filter((row) => row.confirmed).map((row) => row.payLineId)),
  );

  const toggle = (payLineId: string, checked: boolean) =>
    setAbsent((current) => {
      const next = new Set(current);
      if (checked) next.add(payLineId);
      else next.delete(payLineId);
      return next;
    });

  const unchanged =
    absent.size === list.rows.filter((row) => row.confirmed).length &&
    list.rows.every((row) => row.confirmed === absent.has(row.payLineId));
  const discount = list.rows
    .filter((row) => absent.has(row.payLineId))
    .reduce((total, row) => total + (row.discountCents ?? 0), 0);

  const save = () =>
    confirm.mutate([...absent], {
      onSuccess: () =>
        toast.success(absent.size === 0 ? 'Nadie faltó el sábado' : 'Faltas del sábado guardadas'),
    });

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <header className="flex flex-col gap-3">
        <Link
          to={`/semanas/${list.week.id}`}
          className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft aria-hidden className="size-3.5" />
          {formatWeekRange(list.week.startsOn)}
        </Link>
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">¿Quién faltó el sábado?</h1>
          <p className="text-sm text-muted-foreground">
            Sábado {formatDate(list.saturday)}. Al cerrar, el sábado se contó como trabajado. Marca
            a quien no vino: se le descuenta en el sobre de la semana siguiente.
          </p>
        </div>
      </header>

      {!list.editable ? (
        <Alert>
          <AlertDescription>
            La semana siguiente ya se cerró y sus sobres ya se pagaron. Esta lista ya no cambia.
          </AlertDescription>
        </Alert>
      ) : null}

      {list.rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nadie tenía el sábado contado esta semana.</p>
      ) : (
        <Table className="tabular-nums">
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">
                <span className="sr-only">Faltó</span>
              </TableHead>
              <TableHead>Persona</TableHead>
              <TableHead>Obra</TableHead>
              <TableHead className="text-right">Sábado</TableHead>
              <TableHead className="text-right">Descuento</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.rows.map((row) => {
              const id = `absent-${row.payLineId}`;
              const disabled = !list.editable || row.signed || row.discountCents === null;
              return (
                <TableRow
                  key={row.payLineId}
                  data-state={absent.has(row.payLineId) ? 'selected' : undefined}
                >
                  <TableCell>
                    <Checkbox
                      id={id}
                      checked={absent.has(row.payLineId)}
                      disabled={disabled}
                      onCheckedChange={(checked) => toggle(row.payLineId, checked === true)}
                      aria-label={`${row.workerName} faltó el sábado`}
                    />
                  </TableCell>
                  <TableCell>
                    <label htmlFor={id} className="flex flex-col">
                      <span>{row.workerName}</span>
                      <span className="text-xs text-muted-foreground">{row.position}</span>
                    </label>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{row.siteName}</TableCell>
                  <TableCell className="text-right">
                    {row.signed ? (
                      <span className="inline-flex items-center gap-1 text-muted-foreground">
                        <Signature aria-hidden className="size-3.5" />
                        Firmó
                      </span>
                    ) : (
                      formatDayValue(row.days)
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {row.discountCents === null ? (
                      <span className="text-warning">Sin sueldo</span>
                    ) : row.signed ? (
                      '—'
                    ) : (
                      formatCents(-row.discountCents)
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}

      {confirm.isError ? (
        <Alert variant="destructive">
          <AlertDescription>{confirm.error.message}</AlertDescription>
        </Alert>
      ) : null}

      {list.editable && list.rows.length > 0 ? (
        <div className="flex items-center justify-end gap-4">
          <span className="text-sm text-muted-foreground">
            {absent.size === 0
              ? 'Nadie marcado'
              : `${absent.size} ${absent.size === 1 ? 'persona' : 'personas'} · ${formatCents(-discount)} en la semana siguiente`}
          </span>
          <Button onClick={save} disabled={unchanged || confirm.isPending}>
            {confirm.isPending ? <Spinner aria-hidden /> : null}
            Guardar
          </Button>
        </div>
      ) : null}
    </div>
  );
}
