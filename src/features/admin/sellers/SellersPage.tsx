import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';

import { formatShortDay } from '../../../shared/lib/date';
import { Button } from '../../../shared/ui';
import { formatInternational } from '../../auth/phone';
import { fetchSellers } from '../api';
import type { AdminSeller } from '../api';
import styles from '../Admin.module.css';
import { SellerStatusPill } from './SellerStatusPill';

const TABS = [
  { value: 'pending_review', label: 'À valider' },
  { value: 'approved', label: 'Validés' },
  { value: 'rejected', label: 'Refusés' },
  { value: 'suspended', label: 'Suspendus' },
  { value: '', label: 'Tous' },
] as const;

/** A2 : vendeurs. Les demandes à valider s'affichent d'abord (DEC-75). */
export function SellersPage() {
  const [status, setStatus] = useState<string>('pending_review');
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [sellers, setSellers] = useState<AdminSeller[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const request = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const id = ++request.current;
    fetchSellers({ status, search })
      .then((page) => {
        if (id === request.current) {
          setSellers(page.results);
          setFailed(false);
        }
      })
      .catch(() => {
        if (id === request.current) setFailed(true);
      });
  }, [status, search, attempt]);

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Vendeurs</h1>
      <div className={styles.tools}>
        <input
          className={styles.search}
          type="search"
          aria-label="Rechercher un vendeur"
          placeholder="Nom ou téléphone"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <div className={styles.chips} role="group" aria-label="Filtrer par statut">
        {TABS.map((tab) => (
          <button
            key={tab.value || 'all'}
            type="button"
            aria-pressed={status === tab.value}
            onClick={() => {
              setSellers(null);
              setStatus(tab.value);
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {failed ? (
        <div className={styles.state}>
          <p>Impossible de charger les vendeurs.</p>
          <Button variant="secondary" onClick={() => setAttempt((n) => n + 1)}>
            Réessayer
          </Button>
        </div>
      ) : sellers === null ? (
        <p className={styles.muted} role="status">
          Chargement…
        </p>
      ) : sellers.length === 0 ? (
        <p className={styles.state}>Aucun vendeur dans cette liste.</p>
      ) : (
        <ul className={styles.rows}>
          {sellers.map((seller) => (
            <li key={seller.id}>
              <Link to={`/admin/vendeurs/${seller.id}`} className={styles.row}>
                <span className={styles.rowTop}>
                  <strong>{seller.full_name}</strong>
                  <SellerStatusPill status={seller.status} />
                </span>
                <span className={styles.rowMeta}>{formatInternational(seller.phone)}</span>
                <span className={styles.rowMeta}>
                  {seller.documents_submitted ? 'Pièces envoyées' : 'Pièces manquantes'}
                  {!seller.phone_verified && ' · téléphone non confirmé'}
                </span>
                <span className={styles.rowMeta}>
                  Inscrit le {formatShortDay(seller.created_at)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
