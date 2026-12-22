import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';

import { Button } from '../../../shared/ui';
import { formatInternational } from '../../auth/phone';
import { toDeliver } from '../../orders/orderText';
import { fetchAdminOrder } from '../api';
import type { AdminOrder } from '../api';
import styles from './Label.module.css';
import { usePageTitle } from '../../../shared/lib/usePageTitle';

/**
 * Étiquette du colis au nom d’Access Digital Groupe, avec le code de commande lisible (DEC-98).
 * Ni le nom du vendeur ni les prix n'y figurent.
 */
export function LabelPage() {
  usePageTitle('Étiquette');
  const { orderId = '' } = useParams();
  const [order, setOrder] = useState<AdminOrder | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetchAdminOrder(orderId)
      .then(setOrder)
      .catch(() => setFailed(true));
  }, [orderId]);

  const back = (
    <Link to={`/admin/commandes/${orderId}`} className={styles.noPrint}>
      ← Retour à la commande
    </Link>
  );
  if (!order) {
    return (
      <div className={styles.page}>
        {back}
        <p role="status">{failed ? 'Commande introuvable.' : 'Chargement…'}</p>
      </div>
    );
  }

  const articles = order.items.reduce((n, i) => n + toDeliver(i), 0);
  // DEC-184 : le numéro imprimé est celui du WhatsApp du support (même réglage que l'écran).
  const support = (import.meta.env.VITE_SUPPORT_WHATSAPP ?? '').replace(/\D/g, '');
  return (
    <div className={styles.page}>
      <div className={`${styles.tools} ${styles.noPrint}`}>
        {back}
        <Button onClick={() => window.print()}>Imprimer l’étiquette</Button>
      </div>

      <article className={styles.label} aria-label="Étiquette du colis">
        <div className={styles.brand}>
          <strong>Access Digital Groupe</strong>
          <span>{order.delivery.is_dakar ? 'Dakar' : 'Hors de Dakar'}</span>
        </div>

        <p className={styles.code}>{order.code}</p>

        <div className={styles.block}>
          <span className={styles.small}>Destinataire</span>
          <span className={styles.name}>{order.customer.name}</span>
          <span className={styles.phone}>{formatInternational(order.customer.phone)}</span>
          {order.customer.phone_2 && <span>{formatInternational(order.customer.phone_2)}</span>}
        </div>

        <div className={styles.block}>
          <span className={styles.small}>Adresse</span>
          <span>
            {order.customer.address}, <strong>{order.delivery.city}</strong>
          </span>
          {order.customer.landmark && <span>Repère : {order.customer.landmark}</span>}
          {order.customer.preferred_delivery_slot && (
            <span>Créneau : {order.customer.preferred_delivery_slot}</span>
          )}
        </div>

        <div className={styles.foot}>
          {articles} article{articles > 1 ? 's' : ''}
          {order.carrier.name &&
            ` · ${order.carrier.kind === 'external_carrier' ? 'Transporteur' : 'Livreur'} : ${order.carrier.name}`}
          <br />
          En cas de problème, appelez Access Digital Groupe
          {support && (
            <>
              {' '}
              au <strong>{formatInternational(`+${support}`)}</strong> (WhatsApp)
            </>
          )}{' '}
          en donnant le code {order.code}.
        </div>
      </article>
    </div>
  );
}
