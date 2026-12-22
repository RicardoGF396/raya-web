import { Spinner } from 'rgf-ds';
import { cn } from '@/lib/cn';

interface PageLoaderProps {
  /// What is being waited for, when "Cargando…" is not what the screen is doing.
  label?: string;
  className?: string;
}

/**
 * The wait a whole screen shows before it has anything to draw, centred in the space the screen
 * was given.
 *
 * A bare `Spinner` is a 1rem glyph: dropped where the page's content goes, it sits in the top left
 * corner and reads as a stray mark rather than as the screen loading. Every page waited the same
 * way, so the centring lives here once instead of in ten `className`s that would drift apart.
 *
 * `flex-1` claims the height when the page is a flex column that has one; `min-h-60` keeps the box
 * tall enough to centre in when it is not, so the spinner never ends up pinned to the top edge.
 *
 * TODO(rgf-ds): the design system has `Empty` for a screen with nothing in it but no counterpart
 * for a screen that is still loading, so each app invents this. A `Loading` built from the same
 * parts as `Empty` belongs there.
 */
export function PageLoader({ label = 'Cargando…', className }: PageLoaderProps) {
  return (
    <div
      className={cn(
        'flex min-h-60 w-full flex-1 items-center justify-center gap-2 text-sm text-muted-foreground',
        className,
      )}
    >
      <Spinner className="size-4" aria-hidden />
      <span>{label}</span>
    </div>
  );
}
