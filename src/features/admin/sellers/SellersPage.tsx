import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';

import { formatShortDay } from '../../../shared/lib/date';
import { Button } from '../../../shared/ui';
import { formatInternational } from '../../auth/phone';
import { fetchSellers } from '../api';
import type { AdminSeller } from '../api';
import styles from '../Admin.module.css';
import { SellerStatusPill } from './SellerStatusPill';

// DEC-116 : les comptes sont actifs dès l'inscription ; « À valider » ne concerne plus que
// d'anciens comptes, donc la liste s'ouvre sur « Tous ».
const TABS = [
  { value: '', label: 'Tous' },
  { value: 'approved', label: 'Actifs' },
  { value: 'suspended', label: 'Suspendus' },
  { value: 'rejected', label: 'Refusés' },
  { value: 'pending_review', label: 'À valider' },
] as const;

/** A2 : vendeurs (DEC-116). */
export function SellersPage() {
  const [status, setStatus] = useState<string>('');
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
          placeholder="Nom, e-mail ou téléphone"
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
                  {seller.email}
                  {seller.email_verified ? '' : ' · e-mail non confirmé'}
                  {seller.payout_set ? '' : ' · compte de versement manquant'}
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
