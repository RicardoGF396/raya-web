import { cn } from '@/lib/cn';

/**
 * Three things at once make a small tile sit on the surface: a top-down gradient for the light, a
 * hairline on the inside edge where that light catches, and a close shadow underneath. All three
 * tuned small — heavier and it turns to mud.
 */
const RAISED_TILE = cn(
  'relative isolate inline-grid shrink-0 place-items-center bg-primary text-primary-foreground',
  'shadow-[0_1px_1.5px_oklch(0.2_0.05_262/0.35),0_1px_4px_oklch(0.2_0.05_262/0.18)]',
  'ring-1 ring-inset ring-white/25',
  'before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:rounded-[inherit] before:bg-gradient-to-b before:from-white/30 before:via-white/5 before:to-black/10',
);

/// The two slots on their own, for when the square around them is a styled box rather than a path.
const SLOTS =
  'M27 28.5 A7.5 7.5 0 0 1 42 28.5 V67.5 A7.5 7.5 0 0 1 27 67.5 Z ' +
  'M54 46.5 A7.5 7.5 0 0 1 69 46.5 V67.5 A7.5 7.5 0 0 1 54 67.5 Z';

interface RayaMarkProps {
  /** Side of the square, in pixels. */
  size?: number;
  className?: string;
  /**
   * Only when the mark stands alone. Next to the word "Raya" it is decorative, and a title would
   * make a screen reader say the name twice.
   */
  title?: string;
  /**
   * `flat` is the knockout square: one colour, real holes, sits on any background. `raised` is the
   * brand tile — blue, lit from above — for the places where the mark is an object on the surface
   * rather than a glyph in a line of text.
   */
  variant?: 'flat' | 'raised';
}

/**
 * The Raya mark: a solid square with two slots of different length cut out of it.
 *
 * The two lengths are the point — a day is worth one or a half (BR-02), and the week is 5.5 days.
 * It is one path with `evenodd`, so the slots are true holes rather than shapes painted in the
 * background colour: the mark sits on any surface, light or dark, without a variant. The fill is
 * `currentColor`, so it takes the text colour of wherever it is placed.
 */
export function RayaMark({ size = 40, className, title, variant = 'flat' }: RayaMarkProps) {
  const labelling = title ? { role: 'img' as const, 'aria-label': title } : { 'aria-hidden': true };

  if (variant === 'raised') {
    return (
      <span
        {...labelling}
        className={cn(RAISED_TILE, 'rounded-[22%]', className)}
        style={{ width: size, height: size }}
      >
        <svg viewBox="0 0 96 96" width={size} height={size} fill="currentColor" focusable="false">
          <path d={SLOTS} />
        </svg>
      </span>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      className={className}
      fill="currentColor"
      focusable="false"
      {...(title ? { role: 'img' } : { 'aria-hidden': true })}
    >
      {title ? <title>{title}</title> : null}
      <path
        fillRule="evenodd"
        d="M22 0 H74 A22 22 0 0 1 96 22 V74 A22 22 0 0 1 74 96 H22 A22 22 0 0 1 0 74 V22 A22 22 0 0 1 22 0 Z
           M27 28.5 A7.5 7.5 0 0 1 42 28.5 V67.5 A7.5 7.5 0 0 1 27 67.5 Z
           M54 46.5 A7.5 7.5 0 0 1 69 46.5 V67.5 A7.5 7.5 0 0 1 54 67.5 Z"
      />
    </svg>
  );
}
