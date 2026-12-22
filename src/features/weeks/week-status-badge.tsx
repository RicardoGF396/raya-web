import { StatusPill } from '@/components/status-pill';

/**
 * Sprint 4: every screen of a week says whether its numbers can still change. An open week is
 * preliminary; a closed one is what was paid (BR-09).
 */
export function WeekStatusBadge({ status }: { status: 'open' | 'closed' }) {
  return status === 'closed' ? (
    <StatusPill
      tone="neutral"
      title="Así se pagó. Las correcciones van como ajuste en la semana siguiente."
    >
      Cerrada
    </StatusPill>
  ) : (
    <StatusPill tone="warning" title="Los montos pueden cambiar hasta que se cierre la semana.">
      Preliminar
    </StatusPill>
  );
}
