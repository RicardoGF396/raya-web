/// Pesos as typed ("$1,250.50", "1250.5"), to integer cents. Null when it is not a number.
export function parsePesos(input: string): number | null {
  const cleaned = input.replace(/[$\s,]/g, '');
  if (cleaned === '') return null;
  const amount = Number(cleaned);
  if (!Number.isFinite(amount)) return null;
  return Math.round(amount * 100);
}
