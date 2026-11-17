/** Copie de l'objet sans la clé donnée (efface l'erreur d'un champ corrigé). */
export function omit<T extends object, K extends keyof T>(source: T, key: K): Omit<T, K> {
  const copy = { ...source };
  delete copy[key];
  return copy;
}
