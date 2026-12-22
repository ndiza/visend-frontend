import { useEffect, useState } from 'react';
import { Link } from 'react-router';

import { ApiError } from '../../../shared/api/client';
import { formatShortDay } from '../../../shared/lib/date';
import { notify } from '../../../shared/ui/notify';
import { Button } from '../../../shared/ui';
import { closeDispute, fetchDisputes } from '../api';
import type { AdminDispute } from '../api';
import styles from '../Admin.module.css';
import { usePageTitle } from '../../../shared/lib/usePageTitle';

const TABS = [
  { value: 'open', label: 'En cours' },
  { value: 'resolved', label: 'Résolus' },
  { value: 'rejected', label: 'Refusés' },
] as const;

const TONE = { open: styles.wait, resolved: styles.good, rejected: styles.bad };

/** Litiges des vendeurs (DEC-122) : lire, répondre, clore. Aucun effet sur l'argent. */
export function AdminDisputesPage() {
  usePageTitle('Litiges');
  const [status, setStatus] = useState<string>('open');
  const [rows, setRows] = useState<AdminDispute[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetchDisputes(status)
      .then((data) => {
        setRows(data);
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, [status]);

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Litiges</h1>
      <div className={styles.chips} role="group" aria-label="Filtrer par état">
        {TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            aria-pressed={status === tab.value}
            onClick={() => {
              setRows(null);
              setStatus(tab.value);
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {failed ? (
        <p className={styles.muted}>Impossible de charger les litiges.</p>
      ) : rows === null ? (
        <p className={styles.muted} role="status">
          Chargement…
        </p>
      ) : rows.length === 0 ? (
        <p className={styles.muted}>Aucun litige dans cette liste.</p>
      ) : (
        <ul className={styles.rows}>
          {rows.map((row) => (
            <li key={row.id}>
              <DisputeRow
                row={row}
                onClosed={(closed) =>
                  setRows((list) => (list ?? []).filter((r) => r.id !== closed.id))
                }
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function DisputeRow({
  row,
  onClosed,
}: {
  row: AdminDispute;
  onClosed: (closed: AdminDispute) => void;
}) {
  const [response, setResponse] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function close(status: 'resolved' | 'rejected') {
    if (!response.trim()) return setError('Écrivez une réponse au vendeur.');
    setBusy(true);
    try {
      const closed = await closeDispute(row.id, status, response.trim());
      notify(status === 'resolved' ? 'Litige résolu.' : 'Litige refusé.');
      onClosed(closed);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Action impossible. Réessayez.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.row}>
      <span className={styles.rowTop}>
        <strong>
          {row.reason_label} ·{' '}
          <Link to={`/admin/commandes/${row.order_id}`}>Commande {row.order_code}</Link>
        </strong>
        <span className={`${styles.pill} ${TONE[row.status]}`}>{row.status_label}</span>
      </span>
      <span className={styles.rowMeta}>
        <Link to={`/admin/vendeurs/${row.seller_id}`}>{row.seller_name}</Link> · ouvert le{' '}
        {formatShortDay(row.created_at)}
      </span>
      <span className={styles.rowMeta}>« {row.message} »</span>
      {row.status === 'open' ? (
        <div className={styles.disputeReply}>
          <textarea
            aria-label={`Réponse au vendeur : ${row.order_code}`}
            className={styles.input}
            rows={3}
            maxLength={1000}
            value={response}
            onChange={(e) => setResponse(e.target.value)}
            placeholder="Votre réponse au vendeur"
          />
          {error && <p className={styles.late}>{error}</p>}
          <div className={styles.disputeActions}>
            <Button aria-busy={busy} onClick={() => void close('resolved')}>
              Résolu
            </Button>
            <Button variant="secondary" aria-busy={busy} onClick={() => void close('rejected')}>
              Refusé
            </Button>
          </div>
        </div>
      ) : (
        row.admin_response && <span className={styles.rowMeta}>Réponse : {row.admin_response}</span>
      )}
    </div>
  );
}
