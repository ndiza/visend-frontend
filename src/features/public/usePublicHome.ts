import { useEffect, useState } from 'react';

import { fetchPublicHome } from './api';
import type { PublicHome } from './api';

/** Niveaux et produits cochés, lus sans connexion. `failed` : afficher la page sans eux. */
export function usePublicHome() {
  const [data, setData] = useState<PublicHome | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    fetchPublicHome()
      .then((home) => alive && setData(home))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, []);

  return { data, failed };
}
