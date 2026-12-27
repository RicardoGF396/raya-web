/// Accents and case do not matter when matching what was typed: "anahuac" finds "Anáhuac".
export const fold = (value: string) =>
  value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
