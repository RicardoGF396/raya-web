import type { Expense } from './use-expenses';

/** The client's words for each category and payment method (BR-11, BR-12). */

export const CATEGORY_LABELS: Record<Expense['category'], string> = {
  material: 'Material',
  tool: 'Herramienta',
  water_truck: 'Pipa de agua',
  cleaning: 'Limpieza',
  fuel: 'Gasolina',
  freight: 'Flete',
  repair: 'Reparación',
  other: 'Otro',
};

export const PAYMENT_LABELS: Record<Expense['paymentMethod'], string> = {
  cash_reimbursement: 'Reembolso en efectivo',
  fuel_voucher: 'Vale de gasolina',
  company_paid: 'Pagado por la empresa',
};

/// What the payment method means for the money, said once where it is chosen (BR-13).
export const PAYMENT_HINTS: Record<Expense['paymentMethod'], string> = {
  cash_reimbursement: 'Suma al costo de la obra y al efectivo a retirar.',
  fuel_voucher: 'Suma al costo de la obra y al efectivo a retirar.',
  company_paid: 'Suma al costo de la obra, no al efectivo: la empresa ya lo pagó.',
};
