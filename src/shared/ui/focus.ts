/** Après un envoi refusé, place le curseur sur le premier champ en erreur (clavier, lecteur d'écran). */
export function focusFirstInvalid() {
  requestAnimationFrame(() => {
    document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  });
}
