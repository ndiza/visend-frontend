import { useEffect } from 'react';

const REFRESH_MS = 30_000;

/**
 * Étapes à jour en moins d'une minute (DEC-39, ADR-0007) : relit les données toutes les 30 s
 * tant que l'écran est visible, et dès que le vendeur revient sur l'application.
 */
export function usePolling(refresh: () => void) {
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, REFRESH_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refresh]);
}
