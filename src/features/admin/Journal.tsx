import { formatDayTime } from '../../shared/lib/date';
import { Card } from '../../shared/ui';
import type { JournalEntry } from './api';
import { actionLabel, describeEntry } from './journalText';
import styles from './Admin.module.css';

export function Journal({ entries }: { entries: JournalEntry[] | null }) {
  return (
    <Card>
      <h2 className={styles.cardTitle}>Historique des actions</h2>
      {entries === null ? (
        <p className={styles.muted} role="status">
          Chargement…
        </p>
      ) : entries.length === 0 ? (
        <p className={styles.muted}>Aucune action enregistrée pour le moment.</p>
      ) : (
        <ol className={styles.journal}>
          {entries.map((entry, index) => (
            <li key={`${entry.action}-${entry.at}-${index}`}>
              <strong>{actionLabel(entry)}</strong>
              {describeEntry(entry).length > 0 && <span>{describeEntry(entry).join(' · ')}</span>}
              <small>
                {entry.actor} · {formatDayTime(entry.at)}
              </small>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
