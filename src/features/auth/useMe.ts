import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';

import { ApiError } from '../../shared/api/client';
import { fetchMe } from './api';
import type { Me } from './api';

/** Charge l'utilisateur connecté ; sans session, renvoie vers la connexion. */
export function useMe() {
  const navigate = useNavigate();
  const [me, setMe] = useState<Me | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    fetchMe()
      .then((data) => {
        if (active) setMe(data);
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof ApiError && error.status === 403) {
          void navigate('/connexion', { replace: true });
        } else {
          setFailed(true);
        }
      });
    return () => {
      active = false;
    };
  }, [navigate]);

  return { me, setMe, failed };
}
