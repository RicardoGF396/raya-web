import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';

/**
 * The raised brand tile the record entries and the Raya mark share.
 *
 * Flat colour reads as a sticker. What gives a small tile depth is three things at once: a light
 * source implied by a top-to-bottom gradient, a hairline of lighter colour on the inside edge
 * where that light catches, and a shadow close enough underneath to sit the tile on the surface
 * instead of floating it. All three are tuned small — at 18 px anything heavier turns to mud.
 */
export const RAISED_TILE = cn(
  'relative isolate inline-grid shrink-0 place-items-center bg-primary text-primary-foreground',
  'shadow-[0_1px_1.5px_oklch(0.2_0.05_262/0.35),0_1px_4px_oklch(0.2_0.05_262/0.18)]',
  'ring-1 ring-inset ring-white/25',
  "before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:rounded-[inherit] before:bg-gradient-to-b before:from-white/30 before:via-white/5 before:to-black/10",
);

interface RecordIconProps {
  icon: LucideIcon;
  className?: string;
}

export function RecordIcon({ icon: Icon, className }: RecordIconProps) {
  return (
    <span aria-hidden className={cn(RAISED_TILE, 'size-[1.15rem] rounded-[0.35rem]', className)}>
      <Icon className="size-3" strokeWidth={2.5} />
    </span>
  );
}
