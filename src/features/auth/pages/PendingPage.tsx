import { useNavigate } from 'react-router';

import { AuthLayout } from '../../../layouts/AuthLayout';
import { Button, Notice } from '../../../shared/ui';
import { logout } from '../api';
import { useMe } from '../useMe';

const STATUS_TEXT = {
  pending_review: {
    title: 'Compte en cours de vérification',
    body: 'L’équipe VISEND vérifie votre CNI et votre compte de versement. Vous serez prévenu dès la validation.',
  },
  approved: {
    title: 'Compte validé',
    body: 'Votre espace vendeur (catalogue, commandes, commissions) arrive bientôt.',
  },
  rejected: { title: 'Demande refusée', body: 'Corrigez vos informations et renvoyez-les.' },
  suspended: { title: 'Compte suspendu', body: 'Contactez VISEND.' },
} as const;

/**
 * Page d'attente PROVISOIRE après SC-04. Ce n'est pas un écran validé : l'espace vendeur
 * (SC-06 et suivants) attend sa maquette Figma (MISSION §2).
 */
export function PendingPage() {
  const navigate = useNavigate();
  const { me, failed } = useMe();

  async function onLogout() {
    await logout().catch(() => undefined);
    void navigate('/connexion');
  }

  if (failed) return <AuthLayout title="Connexion impossible" subtitle="Réessayez plus tard." />;
  if (!me) return <AuthLayout title="Chargement…" />;

  const text = me.seller ? STATUS_TEXT[me.seller.status] : null;
  return (
    <AuthLayout title={`Bonjour ${me.seller?.full_name ?? me.username}`}>
      {text && (
        <Notice title={text.title}>
          {me.seller?.review_note && me.seller.status !== 'approved' && (
            <>Motif : {me.seller.review_note}. </>
          )}
          {text.body}
        </Notice>
      )}
      {!me.seller && <Notice title="Espace administration en construction." />}
      <Button variant="secondary" onClick={() => void onLogout()}>
        Se déconnecter
      </Button>
    </AuthLayout>
  );
}
