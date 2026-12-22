import {
  Buildings,
  CalendarDots,
  ClipboardText,
  FileText,
  Handshake,
  HardHat,
  LinkSimple,
  Receipt,
  Users,
  type Icon,
} from '@phosphor-icons/react';

/** The app's pages, as the sidebar, the top bar and the search palette list them. */

export interface NavEntry {
  to: string;
  label: string;
  icon: Icon;
  /// A line for the search palette: what the page is for.
  hint: string;
}

export const PRIMARY: readonly NavEntry[] = [
  {
    to: '/asistencia',
    label: 'Asistencia',
    icon: ClipboardText,
    hint: 'Días y firmas de cada obra',
  },
  { to: '/gastos', label: 'Gastos', icon: Receipt, hint: 'Gastos de la semana con su folio' },
  { to: '/acuerdos', label: 'Acuerdos', icon: Handshake, hint: 'Acuerdos de los residentes' },
  { to: '/resumen', label: 'Resumen', icon: FileText, hint: 'Reportes de la semana y Excel' },
];

export const RECORDS: readonly NavEntry[] = [
  { to: '/obras', label: 'Obras', icon: Buildings, hint: 'Catálogo de obras' },
  { to: '/residentes', label: 'Residentes', icon: HardHat, hint: 'Catálogo de residentes' },
  { to: '/trabajadores', label: 'Trabajadores', icon: Users, hint: 'Personas, puestos y sueldos' },
];

export const ADMIN: readonly NavEntry[] = [
  { to: '/semanas', label: 'Semanas', icon: CalendarDots, hint: 'Nómina por semana y cierre' },
  { to: '/links', label: 'Links', icon: LinkSimple, hint: 'Links de captura en celular' },
];

export const ALL: readonly NavEntry[] = [...PRIMARY, ...RECORDS, ...ADMIN];

// Records wear the brand tile, everything else the plain glyph. The sidebar, the top bar and the
// palette read this same set, so an entry cannot end up with one treatment in one place only.
export const RECORD_PATHS: ReadonlySet<string> = new Set(RECORDS.map((item) => item.to));
