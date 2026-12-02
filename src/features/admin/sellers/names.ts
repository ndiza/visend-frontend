/** Compare le nom du vendeur et le titulaire du compte de versement (accents, casse, espaces). */
const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

export function holderDiffers(fullName: string, holder: string | null | undefined): boolean {
  return Boolean(holder) && normalize(holder ?? '') !== normalize(fullName);
}
