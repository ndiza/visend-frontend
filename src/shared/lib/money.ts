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

/**
 * Même formatage que `formatXof`, mais le nombre et l'unité (« F CFA ») sont séparés : utile
 * pour qu'un retour à la ligne (B7) se fasse entre les deux, jamais au milieu du nombre ou de
 * l'unité. `Intl.NumberFormat.formatToParts` ne fait aucun calcul : il découpe le même texte.
 */
export function formatXofParts(amountXof: number): { amount: string; unit: string } {
  if (!Number.isSafeInteger(amountXof)) {
    throw new TypeError(`Montant XOF invalide (entier attendu) : ${amountXof}`);
  }
  const parts = xofFormatter.formatToParts(amountXof);
  const amount = parts
    .filter((p) => p.type !== 'currency' && p.type !== 'literal')
    .map((p) => p.value)
    .join('');
  const unit = parts
    .filter((p) => p.type === 'currency')
    .map((p) => p.value)
    .join('')
    .trim();
  return { amount, unit };
}
