/**
 * Affichage des montants en XOF (ADR-0005).
 *
 * Le frontend ne fait AUCUN calcul financier : il formate des entiers fournis par l'API.
 */
const xofFormatter = new Intl.NumberFormat('fr-SN', {
  style: 'currency',
  currency: 'XOF',
  maximumFractionDigits: 0,
});

export function formatXof(amountXof: number): string {
  if (!Number.isSafeInteger(amountXof)) {
    throw new TypeError(`Montant XOF invalide (entier attendu) : ${amountXof}`);
  }
  return xofFormatter.format(amountXof);
}
