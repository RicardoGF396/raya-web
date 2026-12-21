import type { ReactNode } from 'react';

interface CatalogPageShellProps {
  title: string;
  description: string;
  /** The alta button and anything else that acts on the whole list. */
  actions?: ReactNode;
  children: ReactNode;
}

/** The frame the three record pages share, so they stay siblings rather than three designs. */
export function CatalogPageShell({ title, description, actions, children }: CatalogPageShellProps) {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        {actions}
      </header>
      {children}
    </div>
  );
}
