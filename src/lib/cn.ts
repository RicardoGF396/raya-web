import { twMerge } from 'tailwind-merge';

/**
 * Joins class names and resolves Tailwind conflicts, last one wins.
 *
 * The design system has its own `mergeClasses` inside `cn`, but it does not export it, and its
 * conflict table is its own: a utility it has not grouped survives twice and lets source order
 * decide. This is for Raya's own components, where the classes a caller passes have to beat the
 * ones the component wrote.
 */
export function cn(...classes: Array<string | false | null | undefined>): string {
  return twMerge(classes.filter(Boolean).join(' '));
}
