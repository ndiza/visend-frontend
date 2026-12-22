import { useEffect } from 'react';

import { BRAND_NAME } from '../brand';

/**
 * Titre d'onglet propre à chaque page (relecture du 22/12) : « <titre> · Access Digital Groupe »,
 * ou seulement la marque si aucun titre n'est fourni (ex. page d'accueil publique).
 */
export function usePageTitle(title?: string | null): void {
  useEffect(() => {
    document.title = title ? `${title} · ${BRAND_NAME}` : BRAND_NAME;
    return () => {
      document.title = BRAND_NAME;
    };
  }, [title]);
}
