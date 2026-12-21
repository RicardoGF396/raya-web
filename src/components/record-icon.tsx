import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';

interface RecordIconProps {
  icon: LucideIcon;
  className?: string;
}

/**
 * The flat brand tile for a record entry: solid colour, filled glyph, nothing else.
 *
 * Lucide draws outlines, so the glyph is filled with the tile's foreground and stroked with the
 * tile's own colour. The stroke is what keeps a filled icon readable — without it a building is a
 * blob, because its windows are interior lines that vanish the moment the shape is solid.
 */
export function RecordIcon({ icon: Icon, className }: RecordIconProps) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-grid size-[1.15rem] shrink-0 place-items-center rounded-[0.35rem] bg-primary text-primary-foreground',
        className,
      )}
    >
      <Icon className="size-3 fill-current stroke-primary" strokeWidth={1.75} />
    </span>
  );
}
