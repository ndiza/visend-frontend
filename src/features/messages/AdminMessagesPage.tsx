import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';

import { formatDay } from '../../shared/lib/date';
import { Spinner } from '../../shared/ui';
import admin from '../admin/Admin.module.css';
import { fetchConversations, fetchThread, sendToSeller } from './api';
import type { ConversationRow, Draft } from './api';
import styles from './Chat.module.css';
import { ChatThread } from './ChatThread';
import { useIsStaff } from '../admin/role';
import { usePageTitle } from '../../shared/lib/usePageTitle';

const REFRESH_MS = 15_000;

/**
 * Messages des vendeurs, comme WhatsApp : la liste des discussions (une par vendeur, la plus
 * récente en haut, pastille des non-lus) et la discussion ouverte, où l'admin répond.
 */
export function AdminMessagesPage() {
  usePageTitle('Messages');
  const isStaff = useIsStaff();
  const { sellerId } = useParams();
  const [rows, setRows] = useState<ConversationRow[] | null>(null);
  const [query, setQuery] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);

  const refresh = useCallback(() => {
    fetchConversations()
      .then(setRows)
      .catch(() => setRows((current) => current ?? []));
  }, []);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, REFRESH_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  const current = rows?.find((r) => r.seller_id === sellerId);
  // Recherche d'un vendeur (nom ou téléphone) et discussions non lues seulement.
  const needle = query.trim().toLowerCase();
  const digits = needle.replace(/\D/g, '');
  const shown = (rows ?? []).filter(
    (r) =>
      (!unreadOnly || r.unread > 0) &&
      (!needle ||
        r.seller_name.toLowerCase().includes(needle) ||
        (digits.length >= 3 && (r.seller_phone ?? '').replace(/\D/g, '').includes(digits))),
  );
  const load = useCallback(() => {
    const promise = fetchThread(sellerId ?? '');
    void promise.then(refresh, () => undefined); // la pastille « non lus » se met à jour
    return promise;
  }, [sellerId, refresh]);
  const send = useCallback((draft: Draft) => sendToSeller(sellerId ?? '', draft), [sellerId]);

  return (
    <div className={admin.page}>
      <h1 className={admin.title}>Messages</h1>
      {rows && rows.length > 0 && (
        <div className={admin.tools}>
          <input
            className={admin.search}
            type="search"
            aria-label="Rechercher un vendeur"
            placeholder="Nom ou téléphone du vendeur"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <span className={admin.chips}>
            <button
              type="button"
              aria-pressed={unreadOnly}
              onClick={() => setUnreadOnly((v) => !v)}
            >
              Non lus seulement
            </button>
          </span>
        </div>
      )}
      <div className={styles.inbox}>
        <ul className={styles.list} aria-label="Discussions">
          {rows === null ? (
            <li className={styles.convo}>
              <Spinner />
            </li>
          ) : rows.length === 0 ? (
            <li className={styles.convo}>Aucun message de vendeur pour le moment.</li>
          ) : shown.length === 0 ? (
            <li className={styles.convo}>Aucune discussion ne correspond.</li>
          ) : (
            shown.map((row) => (
              <li key={row.seller_id}>
                <Link
                  to={`/admin/messages/${row.seller_id}`}
                  className={`${styles.convo} ${row.seller_id === sellerId ? styles.convoActive : ''}`}
                  aria-current={row.seller_id === sellerId ? 'true' : undefined}
                >
                  <span className={styles.avatar} aria-hidden="true">
                    {row.seller_name.trim().charAt(0).toUpperCase() || '?'}
                  </span>
                  <span className={styles.convoName}>{row.seller_name}</span>
                  <span className={styles.convoTime}>{formatDay(row.last_at)}</span>
                  <span className={styles.convoLast}>
                    {row.last_sender === 'admin' ? 'Vous : ' : ''}
                    {row.last_text}
                  </span>
                  {row.unread > 0 ? (
                    <span className={styles.badge} aria-label={`${row.unread} non lus`}>
                      {row.unread}
                    </span>
                  ) : (
                    <span />
                  )}
                </Link>
              </li>
            ))
          )}
        </ul>

        {sellerId ? (
          <section aria-label="Discussion">
            <div className={styles.threadHead}>
              <strong>{current?.seller_name ?? 'Vendeur'}</strong>
              {current?.seller_phone && <span>{current.seller_phone}</span>}
              {!isStaff && <Link to={`/admin/vendeurs/${sellerId}`}>Fiche vendeur</Link>}
            </div>
            <ChatThread
              key={sellerId}
              me="admin"
              load={load}
              send={send}
              orderLink={(id) => `/admin/commandes/${id}`}
              empty="Aucun message dans cette discussion."
            />
          </section>
        ) : (
          <p className={admin.muted}>Choisissez une discussion pour la lire et répondre.</p>
        )}
      </div>
    </div>
  );
}
