import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';

import { formatShortDay } from '../../../shared/lib/date';
import { Button } from '../../../shared/ui';
import { formatInternational } from '../../auth/phone';
import { fetchSellers } from '../api';
import type { AdminSeller } from '../api';
import styles from '../Admin.module.css';
import { SellerStatusPill } from './SellerStatusPill';
import { usePageTitle } from '../../../shared/lib/usePageTitle';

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
  usePageTitle('Vendeurs');
  const [status, setStatus] = useState<string>('');
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [sellers, setSellers] = useState<AdminSeller[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const request = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const id = ++request.current;
    fetchSellers({ status, search })
      .then((p) => {
        if (id === request.current) {
          setSellers(p.results);
          setHasMore(p.next !== null);
          setPage(1);
          setFailed(false);
        }
      })
      .catch(() => {
        if (id === request.current) setFailed(true);
      });
  }, [status, search, attempt]);

  // Relecture du 22/12 (P-05) : au-delà de 20 vendeurs, l'admin ne les trouvait que par la
  // recherche. « Voir plus » suit `next`, comme dans le journal.
  function more() {
    fetchSellers({ status, search, page: page + 1 })
      .then((p) => {
        setSellers((rows) => [...(rows ?? []), ...p.results]);
        setHasMore(p.next !== null);
        setPage((n) => n + 1);
      })
      .catch(() => setHasMore(false));
  }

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
      {hasMore && (
        <Button variant="secondary" onClick={more}>
          Voir plus
        </Button>
      )}
    </div>
  );
}
