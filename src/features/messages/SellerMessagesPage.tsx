import { useEffect, useState } from 'react';

import { fetchOrders } from '../orders/api';
import styles from '../seller/SellerPages.module.css';
import { fetchMyMessages, sendMyMessage } from './api';
import type { AttachedOrder } from './api';
import { ChatThread } from './ChatThread';

/** Messages du vendeur avec l'équipe ADG (une seule discussion, comme WhatsApp). */
export function SellerMessagesPage() {
  const [orders, setOrders] = useState<AttachedOrder[]>([]);

  useEffect(() => {
    fetchOrders({})
      .then((page) =>
        setOrders(
          page.results.map((o) => ({
            id: o.id,
            code: o.code,
            customer_name: o.customer.name,
            created_at: o.created_at,
          })),
        ),
      )
      .catch(() => setOrders([]));
  }, []);

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Messages</h1>
      <p className={styles.muted}>
        Écrivez à l’équipe ADG. Vous pouvez joindre une photo, une vidéo ou une commande.
      </p>
      <ChatThread
        me="seller"
        load={fetchMyMessages}
        send={sendMyMessage}
        orders={orders}
        orderLink={(id) => `/app/commandes/${id}`}
        empty="Aucun message pour le moment. Posez votre question, nous vous répondons ici."
      />
    </div>
  );
}
