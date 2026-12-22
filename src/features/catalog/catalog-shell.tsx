import type { ReactNode } from 'react';

interface CatalogPageShellProps {
  /** The alta button and anything else that acts on the whole list. */
  actions?: ReactNode;
  children: ReactNode;
}

/**
 * The frame the record pages share, so they stay siblings rather than several designs.
 *
 * Flush to the top bar and the window's edges, like the attendance grid: the shell pads every page
 * by p-6 and this frame takes it back. The page keeps its grey `--background`, so the white table
 * reads as a sheet and the space it does not use stays grey. The page's buttons go in the table's
 * own bar (`RecordTable`'s `actions`): one bar, never two. `actions` here is only for a page that
 * has no table to put them in.
 */
export function CatalogPageShell({ actions, children }: CatalogPageShellProps) {
  return (
    <div className="flex h-[calc(100%+3rem)] min-h-0 flex-col">
      {actions ? (
        <div className="flex h-12 shrink-0 items-center justify-end gap-2 border-b border-border bg-card px-4">
          {actions}
        </div>
      ) : null}
      {children}
    </div>
  );
}
