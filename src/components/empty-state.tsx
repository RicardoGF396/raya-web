import type { ReactNode } from 'react';
import { Plus, Rows } from '@phosphor-icons/react';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from 'rgf-ds';
import { cn } from '@/lib/cn';

/**
 * What an empty list shows: a small drawing of a record on a dotted sheet, a title that says what
 * is missing, one line on how it gets filled, and the action that fills it.
 *
 * TODO(rgf-ds): EmptyMedia should offer this "illustration" variant (DS-18).
 */
export function EmptyState({
  icon,
  title,
  description,
  children,
  className,
}: {
  /// The entity's icon, drawn inside the record.
  icon?: ReactNode;
  title: string;
  description?: ReactNode;
  /// Buttons that fill the list.
  children?: ReactNode;
  className?: string;
}) {
  return (
    <Empty className={cn('gap-5 border-0 py-16', className)}>
      <EmptyMedia className="mb-1">
        <EmptyIllustration icon={icon} />
      </EmptyMedia>
      <EmptyHeader className="gap-1.5">
        <EmptyTitle className="text-lg font-semibold">{title}</EmptyTitle>
        {description ? (
          <EmptyDescription className="max-w-xs">{description}</EmptyDescription>
        ) : null}
      </EmptyHeader>
      {children ? (
        <EmptyContent className="flex-row justify-center gap-2">{children}</EmptyContent>
      ) : null}
    </Empty>
  );
}

// Each corner's plus sits centred on the corner itself.
const CORNERS = [
  'top-0 left-0 -translate-x-1/2 -translate-y-1/2',
  'top-0 right-0 translate-x-1/2 -translate-y-1/2',
  'bottom-0 left-0 -translate-x-1/2 translate-y-1/2',
  'bottom-0 right-0 translate-x-1/2 translate-y-1/2',
];

function EmptyIllustration({ icon }: { icon?: ReactNode }) {
  return (
    <div aria-hidden className="relative size-36">
      {/* A dotted sheet that fades out towards its edges. */}
      <div
        className="absolute inset-2 text-border"
        style={{
          backgroundImage: 'radial-gradient(currentColor 1px, transparent 1px)',
          backgroundSize: '8px 8px',
          maskImage: 'radial-gradient(circle at center, black 45%, transparent 75%)',
        }}
      />
      {CORNERS.map((corner) => (
        <Plus key={corner} className={cn('absolute size-3 text-muted-foreground/50', corner)} />
      ))}
      {/* The record: a card inside a card, with an icon and two lines of text. */}
      <div className="absolute inset-x-7 inset-y-6 rounded-[1.1rem] border border-border bg-card p-1 shadow-sm">
        <div className="flex h-full flex-col gap-2.5 rounded-[0.8rem] border border-border p-3">
          <span className="grid size-6 place-items-center rounded-md border border-border text-muted-foreground [&>svg]:size-3.5">
            {icon ?? <Rows />}
          </span>
          <span className="mt-auto h-1 w-4/5 rounded-full bg-border" />
          <span className="h-1 w-1/2 rounded-full bg-border" />
        </div>
      </div>
    </div>
  );
}
