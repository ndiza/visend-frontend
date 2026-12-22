import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';

import { formatDayTime } from '../../shared/lib/date';
import { Button } from '../../shared/ui';
import { fetchGlobalJournal } from './api';
import type { GlobalJournalEntry } from './api';
import styles from './Admin.module.css';
import { actionLabel, describeEntry } from './journalText';
import { usePageTitle } from '../../shared/lib/usePageTitle';

const CATEGORIES = [
  { value: '', label: 'Tout' },
  { value: 'money', label: 'Argent' },
  { value: 'stock', label: 'Stock' },
  { value: 'orders', label: 'Commandes' },
  { value: 'sellers', label: 'Vendeurs' },
  { value: 'products', label: 'Produits' },
  { value: 'cities', label: 'Villes' },
] as const;

/** SC-41 : journal global, du plus récent au plus ancien, en lecture seule (DEC-97). */
export function JournalPage() {
  usePageTitle('Journal');
  const [category, setCategory] = useState('');
  const [entries, setEntries] = useState<GlobalJournalEntry[] | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const request = useRef(0);

  useEffect(() => {
    const id = ++request.current;
    fetchGlobalJournal({ category, page: 1 })
      .then((p) => {
        if (id !== request.current) return;
        setEntries(p.results);
        setHasMore(p.next !== null);
        setPage(1);
      })
      .catch(() => {
        if (id === request.current) setEntries([]);
      });
  }, [category]);

  function more() {
    fetchGlobalJournal({ category, page: page + 1 })
      .then((p) => {
        setEntries((e) => [...(e ?? []), ...p.results]);
        setHasMore(p.next !== null);
        setPage(page + 1);
      })
      .catch(() => setHasMore(false));
  }

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Journal</h1>
      <p className={styles.muted}>
        Chaque action de l’équipe, avec son auteur et sa date. Rien ne peut y être modifié.
      </p>
      <div className={styles.chips} role="group" aria-label="Catégorie">
        {CATEGORIES.map((c) => (
          <button
            key={c.value || 'all'}
            type="button"
            aria-pressed={category === c.value}
            onClick={() => {
              setEntries(null);
              setCategory(c.value);
            }}
          >
            {c.label}
          </button>
        ))}
      </div>
      {entries === null ? (
        <p className={styles.muted}>Chargement…</p>
      ) : entries.length === 0 ? (
        <p className={styles.state}>Aucune action.</p>
      ) : (
        <ol className={styles.journal}>
          {entries.map((e, i) => (
            <li key={`${e.at}-${i}`}>
              <strong>
                {actionLabel(e)}
                {e.object && (
                  <>
                    {' · '}
                    {e.link ? (
                      <Link className={styles.textLink} to={e.link}>
                        {e.object}
                      </Link>
                    ) : (
                      e.object
                    )}
                  </>
                )}
              </strong>
              {describeEntry(e).length > 0 && <span>{describeEntry(e).join(' · ')}</span>}
              <small>
                {e.actor} · {formatDayTime(e.at)}
              </small>
            </li>
          ))}
        </ol>
      )}
      {hasMore && (
        <Button variant="secondary" onClick={more}>
          Voir plus
        </Button>
      )}
    </div>
  );
}
