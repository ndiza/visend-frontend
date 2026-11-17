/** « 48 Mo », « 750 ko » : taille d'un fichier lisible avant un téléchargement. */
export function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    const mo = bytes / (1024 * 1024);
    return `${mo >= 10 ? Math.round(mo) : mo.toFixed(1).replace('.', ',')} Mo`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} ko`;
}
