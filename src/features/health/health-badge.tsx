import { Badge, Spinner } from 'rgf-ds';
import { useHealth } from './use-health';
import { t } from '@/i18n';

/** Sprint 0 proof that the session reaches the API: it shows the signed-in user. */
export function HealthBadge() {
  const { data, isPending, isError } = useHealth();

  if (isPending) return <Spinner aria-label={t('status.loading')} />;
  if (isError || data?.status !== 'ok') {
    return <Badge variant="destructive">{t('status.apiDown')}</Badge>;
  }

  return (
    <div className="flex items-center gap-2">
      <Badge variant="secondary">{t('status.apiOk')}</Badge>
      {data.user?.email ? (
        <span className="text-sm text-muted-foreground">{data.user.email}</span>
      ) : null}
    </div>
  );
}
