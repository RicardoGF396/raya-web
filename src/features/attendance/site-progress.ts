import type { SiteProgress } from './use-attendance';

/// What is left on a site, in a few words: the first thing to fix, or where it stands.
export function progressLabel(progress: SiteProgress): string {
  const parts: string[] = [];
  if (progress.conflicts > 0) {
    parts.push(progress.conflicts === 1 ? '1 conflicto' : `${progress.conflicts} conflictos`);
  }
  if (progress.openPunches > 0) {
    parts.push(`${progress.openPunches} sin salida`);
  }
  if (progress.missingWage > 0) {
    parts.push(`${progress.missingWage} sin sueldo`);
  }
  if (parts.length > 0) return parts.join(' · ');
  return progress.status === 'reviewed' ? 'Revisada' : 'Sin revisar';
}

/// The sites still to look at, in the order the list shows them.
export function pendingFirst(progress: readonly SiteProgress[]): SiteProgress[] {
  return progress.filter((entry) => entry.status !== 'reviewed');
}

/// Where the week stands as a whole: something to fix, something still to review, or done.
export type WeekState = 'issues' | 'pending' | 'done';

export function weekState(progress: readonly SiteProgress[]): WeekState {
  if (progress.some((entry) => entry.status === 'issues')) return 'issues';
  if (progress.some((entry) => entry.status !== 'reviewed')) return 'pending';
  return 'done';
}

/// One colour per site status, shared by the list's dots and the donut's legend.
export const STATUS_COLOR: Record<SiteProgress['status'], string> = {
  issues: 'bg-destructive',
  unreviewed: 'bg-warning',
  reviewed: 'bg-success',
};
