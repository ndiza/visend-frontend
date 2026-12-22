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

/**
 * Relecture du 03/12 et du 08/12 : l'espace fine (U+202F) que `Intl` choisit comme séparateur
 * de milliers (et à l'intérieur de « F CFA ») est presque invisible dans plusieurs polices
 * (« 9900 FCFA »). Une espace normale la rend visible, mais reste sécable : le navigateur peut
 * couper un montant entre les milliers ou entre « F » et « CFA » (relecture du 22/12). Une espace
 * insécable (U+00A0) garde la même largeur dans Plus Jakarta Sans, sans jamais être coupée.
 */
const NARROW_SPACE = /\u202f/g;
const NBSP = '\u00a0';

export function formatXof(amountXof: number): string {
  if (!Number.isSafeInteger(amountXof)) {
    throw new TypeError(`Montant XOF invalide (entier attendu) : ${amountXof}`);
  }
  return xofFormatter.format(amountXof).replace(NARROW_SPACE, NBSP);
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
    .join('')
    .replace(NARROW_SPACE, NBSP);
  const unit = parts
    .filter((p) => p.type === 'currency')
    .map((p) => p.value)
    .join('')
    .trim()
    .replace(NARROW_SPACE, NBSP);
  return { amount, unit };
}
