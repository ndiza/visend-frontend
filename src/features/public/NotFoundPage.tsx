import { useEffect, useState } from 'react';
import { Link } from 'react-router';

import { AuthLayout } from '../../layouts/AuthLayout';
import { fetchMe } from '../auth/api';

/**
 * Adresse inconnue : on le dit clairement, au lieu de renvoyer vers la connexion (un vendeur
 * ou un admin déjà connecté croyait avoir été déconnecté). Le lien mène à son propre espace.
 */
export function NotFoundPage() {
  const [space, setSpace] = useState<{ to: string; label: string } | null>(null);

  useEffect(() => {
    let active = true;
    fetchMe()
      .then((me) => {
        if (!active) return;
        setSpace(
          me.role === 'admin'
            ? { to: '/admin', label: 'Aller à l’espace admin' }
            : { to: '/app', label: 'Aller à mon espace' },
        );
      })
      .catch(() => {
        if (active) setSpace({ to: '/connexion', label: 'Se connecter' });
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <AuthLayout title="Page introuvable" subtitle="Cette adresse n’existe pas ou a changé.">
      {space && (
        <p>
          <Link to={space.to}>{space.label}</Link>
        </p>
      )}
      <p>
        <Link to="/">Accueil du site</Link>
      </p>
    </AuthLayout>
  );
}
