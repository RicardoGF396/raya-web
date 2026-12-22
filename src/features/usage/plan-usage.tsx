import { Database, Signature } from '@phosphor-icons/react';
import { Progress, ProgressLabel, ProgressValue, Skeleton } from 'rgf-ds';
import { cn } from '@/lib/cn';
import { formatBytes, usageTone, useUsage, type Usage, type UsageTone } from './use-usage';

const PLAN_LABEL: Record<Usage['plan'], string> = { free: 'Plan gratuito', pro: 'Plan Pro' };

// TODO(rgf-ds): DS-21. Progress has no tone, so the indicator is coloured from outside.
const INDICATOR: Record<UsageTone, string> = {
  ok: '[&_[data-slot=progress-indicator]]:bg-success',
  near: '[&_[data-slot=progress-indicator]]:bg-warning',
  full: '[&_[data-slot=progress-indicator]]:bg-destructive',
};

/**
 * The bottom of the sidebar: how full the Supabase plan is, so Normis knows ahead of time when the
 * free plan is running out. Quiet while there is room; it speaks up past 70 %.
 */
export function PlanUsage() {
  const { data, isPending, isError } = useUsage();
  // Nothing to say is better than a broken corner: the meter is a courtesy, not a feature.
  if (isError) return null;

  if (isPending) {
    return (
      <div className="flex flex-col gap-3 px-3 py-3" aria-hidden>
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-6 w-full" />
        <Skeleton className="h-6 w-full" />
      </div>
    );
  }

  const meters = [
    {
      key: 'database',
      label: 'Base de datos',
      icon: Database,
      used: data.database.usedBytes,
      limit: data.database.limitBytes,
    },
    {
      key: 'storage',
      label: 'Firmas y archivos',
      icon: Signature,
      used: data.storage.usedBytes,
      limit: data.storage.limitBytes,
    },
  ];
  const worst = meters.reduce<UsageTone>((tone, meter) => {
    const next = usageTone(meter.used / meter.limit);
    return next === 'full' || tone === 'full' ? 'full' : next === 'near' ? 'near' : tone;
  }, 'ok');

  return (
    <section aria-label="Espacio del plan" className="flex flex-col gap-3 px-3 py-3">
      <div className="text-[0.7rem] font-medium text-muted-foreground">
        Espacio · {PLAN_LABEL[data.plan]}
      </div>
      {meters.map((meter) => {
        const share = Math.min(meter.used / meter.limit, 1);
        return (
          <Progress
            key={meter.key}
            value={Math.round(share * 100)}
            className={cn('gap-1.5', INDICATOR[usageTone(share)])}
            title={`${formatBytes(meter.used)} de ${formatBytes(meter.limit)}`}
          >
            <ProgressLabel className="flex items-center gap-1.5 text-[0.75rem] font-normal">
              <meter.icon aria-hidden className="size-3.5 text-muted-foreground" />
              {meter.label}
            </ProgressLabel>
            <ProgressValue className="text-[0.7rem]">
              {() => `${formatBytes(meter.used)} de ${formatBytes(meter.limit)}`}
            </ProgressValue>
          </Progress>
        );
      })}
      {worst !== 'ok' ? (
        <p
          className={cn(
            'text-[0.7rem] leading-snug',
            worst === 'full' ? 'text-destructive' : 'text-muted-foreground',
          )}
        >
          {worst === 'full'
            ? 'Casi no queda espacio. Al llenarse, la base deja de guardar cambios: conviene pasar al plan Pro.'
            : 'Se está llenando. Cuando pase del 90 % conviene pasar al plan Pro.'}
        </p>
      ) : null}
    </section>
  );
}
