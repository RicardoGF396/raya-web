import type { Icon } from '@phosphor-icons/react';
import { cn } from '@/lib/cn';

interface RecordIconProps {
  icon: Icon;
  className?: string;
}

/**
 * The flat brand tile for a record entry: solid colour, filled glyph, nothing else.
 *
 * `weight="fill"` is Phosphor's own filled cut, drawn as a filled shape with its counters kept —
 * a building keeps its windows. Filling an outline icon instead turns it into a blob, which is
 * what the earlier version had to work around by stroking it back.
 */
export function RecordIcon({ icon: Glyph, className }: RecordIconProps) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-grid size-[1.15rem] shrink-0 place-items-center rounded-[0.35rem] bg-primary text-primary-foreground',
        className,
      )}
    >
      <Glyph className="size-3" weight="fill" />
    </span>
  );
}
