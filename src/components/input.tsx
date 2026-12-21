import type { ComponentProps } from 'react';
import { Input as DesignSystemInput } from 'rgf-ds';

/**
 * TODO(rgf-ds): DS-03. The design system's `Input` writes its height by hand (`h-8`) and takes no
 * size, while `Button` has four and `SelectTrigger` two. This adds the same scale and the `xl` step
 * the scale is missing. Delete this file the day `Input` takes a size of its own.
 * See docs/design-system.md.
 */

/// Button's own scale, continued: h-6, h-7, h-8, h-9 — so xl is h-10.
/// Those are 24/28/32/36 px nominally, but the theme sets the root font to 90%
/// (`--wds-root-font-size`), so they actually render at 0.9x: 21.6/25.2/28.8/32.4, and xl is 36.
const SIZES = {
  sm: 'h-7 px-2.5 text-[0.8rem]',
  default: '',
  lg: 'h-9',
  xl: 'h-10 px-3 text-base',
} as const;

export type InputSize = keyof typeof SIZES;

/**
 * `size` has to shadow the native attribute of the same name, which takes a character count and is
 * all but unused. That collision is the likeliest reason the design system left the prop out —
 * naming it anything else would break the symmetry with `Button`, and keeping both would be worse.
 */
type InputProps = Omit<ComponentProps<'input'>, 'size'> & { size?: InputSize };

export function Input({ size = 'default', className, ...props }: InputProps) {
  // The design system's `cn` is not tailwind-merge: it ships its own `mergeClasses`, which walks
  // the classes right to left and keeps the last one of each conflict group. Same outcome here —
  // this height wins over its `h-8` — but the conflict table is theirs, so a utility they have not
  // grouped would survive twice and let source order decide.
  const classes = [SIZES[size], className].filter(Boolean).join(' ');
  return <DesignSystemInput className={classes || undefined} {...props} />;
}
