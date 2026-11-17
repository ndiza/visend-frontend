import { useNavigate } from 'react-router';

import { Button, Card } from '../../shared/ui';
import { logout } from '../auth/api';
import { formatInternational } from '../auth/phone';
import { useSeller } from './SellerContext';
import styles from './SellerPages.module.css';

const WALLET_LABEL: Record<string, string> = { wave: 'Wave', orange_money: 'Orange Money' };

/** Onglet « Compte » : identité, compte de versement, déconnexion. */
export function AccountPage() {
  const { me } = useSeller();
  const navigate = useNavigate();

  async function onLogout() {
    await logout().catch(() => undefined);
    void navigate('/connexion');
  }

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Mon compte</h1>
      <Card>
        <dl className={styles.rows}>
          <div>
            <dt>Nom</dt>
            <dd>{me.seller?.full_name}</dd>
          </div>
          <div>
            <dt>Téléphone</dt>
            <dd>{me.seller ? formatInternational(me.seller.phone) : ''}</dd>
          </div>
          <div>
            <dt>Commissions versées sur</dt>
            <dd>{WALLET_LABEL[me.seller?.payout_wallet ?? ''] ?? 'Non renseigné'}</dd>
          </div>
        </dl>
      </Card>
      <Button variant="secondary" onClick={() => void onLogout()}>
        Se déconnecter
      </Button>
    </div>
  );
}
