import { useCallback, useEffect, useState } from 'react';

import { apiErrorMessage } from '../../shared/lib/apiError';
import { formatDate } from '../../shared/lib/date';
import { Button, Card, Notice, TextField } from '../../shared/ui';
import {
  createAnnouncement,
  deleteAnnouncement,
  fetchAnnouncementsAdmin,
  updateAnnouncement,
} from './api';
import type { AdminAnnouncement } from './api';
import styles from './Admin.module.css';
import { ConfirmAction } from './Confirm';
import { usePageTitle } from '../../shared/lib/usePageTitle';

/**
 * « Communiqués ADG » : l'admin écrit un message court ; tous les vendeurs le lisent sur leur
 * accueil, du plus récent au plus ancien. Masquer le retire sans le perdre.
 */
export function AdminAnnouncementsPage() {
  usePageTitle('Communiqués');
  const [rows, setRows] = useState<AdminAnnouncement[] | null>(null);
  const [notice, setNotice] = useState<{ tone: 'success' | 'danger'; text: string }>();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');

  const load = useCallback(() => {
    fetchAnnouncementsAdmin()
      .then(setRows)
      .catch(() => setRows([]));
  }, []);

  useEffect(load, [load]);

  async function run(action: () => Promise<unknown>, success: string) {
    try {
      await action();
      setNotice({ tone: 'success', text: success });
      load();
    } catch (err) {
      setNotice({
        tone: 'danger',
        text: apiErrorMessage(err, 'L’enregistrement n’a pas abouti.'),
      });
    }
  }

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Communiqués ADG</h1>
      <p className={styles.muted}>
        Écrivez un message à tous les vendeurs : nouveaux produits, jours fériés, changements… Il
        apparaît sur leur accueil.
      </p>
      {notice && <Notice tone={notice.tone} title={notice.text} />}

      <Card>
        <h2 className={styles.cardTitle}>Nouveau communiqué</h2>
        <TextField
          label="Titre"
          maxLength={120}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <textarea
          aria-label="Message"
          className={`${styles.input} ${styles.message}`}
          rows={4}
          maxLength={2000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Votre message aux vendeurs"
        />
        <Button
          onClick={() =>
            void run(
              () =>
                createAnnouncement({ title: title.trim(), body: body.trim() }).then(() => {
                  setTitle('');
                  setBody('');
                }),
              'Communiqué publié.',
            )
          }
        >
          Publier
        </Button>
      </Card>

      {rows === null ? (
        <p className={styles.muted}>Chargement…</p>
      ) : rows.length === 0 ? (
        <p className={styles.muted}>Aucun communiqué pour le moment.</p>
      ) : (
        <ul className={styles.rows}>
          {rows.map((row) => (
            <li key={row.id} className={styles.row}>
              <span className={styles.rowTop}>
                <strong>{row.title}</strong>
                <span className={`${styles.pill} ${row.is_active ? styles.good : styles.bad}`}>
                  {row.is_active ? 'En ligne' : 'Masqué'}
                </span>
              </span>
              <span className={styles.rowMeta}>Publié le {formatDate(row.created_at)}</span>
              <p className={styles.messageText}>{row.body}</p>
              <span className={styles.tools}>
                <Button
                  variant="secondary"
                  onClick={() =>
                    void run(
                      () => updateAnnouncement(row.id, { is_active: !row.is_active }),
                      `« ${row.title} » ${row.is_active ? 'masqué' : 'remis en ligne'}.`,
                    )
                  }
                >
                  {row.is_active ? 'Masquer' : 'Remettre en ligne'}
                </Button>
                <ConfirmAction
                  label={`Supprimer « ${row.title} »`}
                  question={<p>Supprimer ce communiqué ? Les vendeurs ne le verront plus.</p>}
                  confirmLabel="Oui, supprimer"
                  onConfirm={() =>
                    run(() => deleteAnnouncement(row.id), `« ${row.title} » supprimé.`)
                  }
                />
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
