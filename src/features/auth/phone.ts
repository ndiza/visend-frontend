/**
 * Saisie du téléphone avec le préfixe « +221 » affiché : l'utilisateur tape les 9 chiffres.
 * Simple confort : la validation qui fait foi est celle du serveur (normalize_phone).
 */
export const PHONE_PREFIX = '+221';

export function phoneDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  // Numéro collé avec l'indicatif (221 77 000 00 01) : on le retire.
  return digits.length === 12 && digits.startsWith('221') ? digits.slice(3) : digits;
}

export function toInternational(raw: string): string {
  return `${PHONE_PREFIX}${phoneDigits(raw)}`;
}

/** Message à afficher sous le champ, ou undefined si la saisie a la bonne forme. */
export function phoneProblem(raw: string): string | undefined {
  const digits = phoneDigits(raw);
  if (!digits) return 'Indiquez votre numéro de téléphone.';
  if (digits.length !== 9) return 'Le numéro doit avoir 9 chiffres, par exemple 77 000 00 01.';
  return undefined;
}

/** « +221770000001 » → « 770000001 » pour pré-remplir un champ qui affiche déjà +221. */
export function withoutPrefix(phone: string): string {
  return phone.startsWith(PHONE_PREFIX) ? phone.slice(PHONE_PREFIX.length) : phone;
}

const NBSP = '\u00a0'; // espace insécable : le numéro ne se coupe pas en fin de ligne

/** « 770000001 » → « 77 000 00 01 » (format lu au Sénégal). */
export function formatLocal(digits: string): string {
  const d = phoneDigits(digits);
  return d.length === 9 ? [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7)].join(NBSP) : d;
}

/** « +221770000001 » → « +221 77 000 00 01 ». */
export function formatInternational(phone: string): string {
  return `${PHONE_PREFIX}${NBSP}${formatLocal(withoutPrefix(phone))}`;
}
