import type { Site } from '@/features/catalog/use-catalog';

/**
 * Which week, residente and obra the attendance screen opens on, from its address. Pure, so a
 * screen fetched ahead of time asks for the same grid the screen will show.
 */

export const ALL_SUPERVISORS = 'todos';

/// The sites the panel lists for a residente (or for all of them), in Spanish alphabetical order.
export function visibleSites(sites: readonly Site[] | undefined, supervisorId: string): Site[] {
  return (sites ?? [])
    .filter((site) => supervisorId === ALL_SUPERVISORS || site.supervisor?.id === supervisorId)
    .sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

/// The site asked for when it is on the list, else the first one.
export function pickSite(visible: readonly Site[], requested: string | null): Site | undefined {
  return visible.find((candidate) => candidate.id === requested) ?? visible[0];
}
