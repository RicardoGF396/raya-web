import { Lock } from '@phosphor-icons/react';
import { Badge } from 'rgf-ds';

/**
 * Sprint 4: every screen of a week says whether its numbers can still change. An open week is
 * preliminary; a closed one is what was paid (BR-09).
 */
export function WeekStatusBadge({ status }: { status: 'open' | 'closed' }) {
  return status === 'closed' ? (
    <Badge
      variant="secondary"
      title="Así se pagó. Las correcciones van como ajuste en la semana siguiente."
    >
      <Lock aria-hidden weight="bold" />
      Cerrada
    </Badge>
  ) : (
    <Badge variant="outline" title="Los montos pueden cambiar hasta que se cierre la semana.">
      Preliminar
    </Badge>
  );
}
