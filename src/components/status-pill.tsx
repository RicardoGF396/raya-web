import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/**
 * A status as a dot and its name: the colour says it at a glance, the word says it exactly.
 * Replaces the filled badges in tables, which competed with the data around them.
 *
 * TODO(rgf-ds): Badge should offer this "dot" variant (DS-16).
 */
export type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const DOT: Record<StatusTone, string> = {
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-destructive',
  info: 'bg-info',
  neutral: 'bg-muted-foreground/50',
};

export function StatusPill({
  tone,
  children,
  className,
  title,
}: {
  tone: StatusTone;
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  return (
    <span
      title={title}
      className={cn(
        'inline-flex h-6 items-center gap-2 px-2 text-[0.875rem] font-normal whitespace-nowrap text-foreground',
        className,
      )}
    >
      <span aria-hidden className={cn('size-[10px] shrink-0 rounded-[4px]', DOT[tone])} />
      {children}
    </span>
  );
}
