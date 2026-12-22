import { useEffect, useState } from 'react';

import { fetchOrders } from '../orders/api';
import styles from '../seller/SellerPages.module.css';
import { fetchMyMessages, fetchMyMessagesStatus, sendMyMessage } from './api';
import type { AttachedOrder } from './api';
import { ChatThread } from './ChatThread';
import type { WriteAccess } from './ChatThread';
import { usePageTitle } from '../../shared/lib/usePageTitle';

// Permissif tant que le statut n'est pas encore connu (chargement) ou indisponible : le
// serveur reste la seule source de vérité (refusera l'envoi si besoin), l'écran ne doit pas
// bloquer l'accès à la lecture ni figer la zone de saisie sans raison.
const PERMISSIVE_STATUS: WriteAccess = { canWrite: true, reason: 'ok', maxFilesPerMessage: 5 };

/** Messages du vendeur avec l'équipe ADG (une seule discussion, comme WhatsApp). */
export function SellerMessagesPage() {
  usePageTitle('Messages');
  const [orders, setOrders] = useState<AttachedOrder[]>([]);
  const [writeAccess, setWriteAccess] = useState<WriteAccess>(PERMISSIVE_STATUS);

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

  useEffect(() => {
    fetchMyMessagesStatus()
      .then((status) =>
        setWriteAccess({
          canWrite: status.can_write,
          reason: status.reason,
          maxFilesPerMessage: status.max_files_per_message,
          filesLeftToday: status.files_left_today,
          bytesLeftToday: status.bytes_left_today,
        }),
      )
      .catch(() => setWriteAccess(PERMISSIVE_STATUS));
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
        writeAccess={writeAccess}
      />
    </div>
  );
}
