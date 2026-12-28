/** Références des paiements enregistrés à la main (28/12/2026). */

/** Mots seuls qui ne sont pas des références (28/12/2026) ; le serveur refuse aussi. */
const GENERIC_REFERENCES = new Set([
  'wave',
  'orange',
  'orangemoney',
  'om',
  'espece',
  'especes',
  'cash',
  'liquide',
  'paye',
  'paiement',
  'ok',
  'mobilemoney',
]);

function compact(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

export function referenceProblem(reference: string): string | undefined {
  if (GENERIC_REFERENCES.has(compact(reference)))
    return `« ${reference} » n’est pas une référence : recopiez l’identifiant de la transaction.`;
  return undefined;
}

/** Espèces : référence unique proposée, ex. ESP-ABLAYE-SOW-28-12 (modifiable). */
export function cashReference(name: string, now = new Date()): string {
  const slug = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 24);
  const day = String(now.getDate()).padStart(2, '0');
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `ESP-${slug}-${day}-${month}`;
}
