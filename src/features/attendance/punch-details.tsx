import { useQuery } from '@tanstack/react-query';
import { Skeleton } from 'rgf-ds';
import { apiFetch } from '@/lib/api-client';
import type { ApiData } from '@/lib/api-types';
import { formatClock } from '@/lib/format';
import type { MatrixCell } from './use-attendance';

type SignatureUrl = ApiData<'/api/v1/punches/{id}/signature', 'get'>;
type PunchRef = NonNullable<MatrixCell['punchIn']>;

/// The signed URL lives five minutes; it is fetched only when somebody looks (BR-19).
function useSignatureUrl(punchId: string) {
  return useQuery({
    queryKey: ['signature', punchId],
    queryFn: () => apiFetch<SignatureUrl>(`/punches/${punchId}/signature`),
    staleTime: 4 * 60_000,
    gcTime: 4 * 60_000,
  });
}

function PunchLine({ label, punch }: { label: string; punch: PunchRef }) {
  const signature = useSignatureUrl(punch.id);
  return (
    <div className="flex flex-col gap-1">
      <span>
        {label} {formatClock(punch.at)}
        {punch.outsideHours ? ' · fuera de horario' : ''}
      </span>
      {signature.data ? (
        <img
          src={signature.data.url}
          alt={`Firma de ${label.toLowerCase()}`}
          className="h-14 w-40 rounded-sm bg-white object-contain"
        />
      ) : signature.isError ? (
        <span className="opacity-70">No se pudo cargar la firma.</span>
      ) : (
        <Skeleton className="h-14 w-40" />
      )}
    </div>
  );
}

/** What is behind a day captured with signatures: the times, the signatures and what to review. */
export function PunchDetails({ cell }: { cell: MatrixCell }) {
  return (
    <div className="flex flex-col gap-2 text-left">
      {cell.punchIn ? <PunchLine label="Entrada" punch={cell.punchIn} /> : null}
      {cell.punchOut ? (
        <PunchLine label="Salida" punch={cell.punchOut} />
      ) : (
        <span>Sin firma de salida: queda pendiente hasta que se resuelva (BR-18).</span>
      )}
      {cell.conflict ? (
        <span>Ya tiene asistencia en otra obra ese día; el día no se sumó (BR-03).</span>
      ) : null}
      {cell.addedOnSite ? (
        <span>Se agregó en obra: no estaba en la lista de esta obra.</span>
      ) : null}
    </div>
  );
}
