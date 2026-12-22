import { useCallback, useEffect, useState } from 'react';

import { apiErrorMessage } from '../../shared/lib/apiError';
import { Button, Card, Notice, TextField } from '../../shared/ui';
import {
  createTrainingLink,
  deleteTrainingLink,
  fetchTrainingLinksAdmin,
  updateTrainingLink,
} from './api';
import type { AdminTrainingLink } from './api';
import styles from './Admin.module.css';
import { ConfirmAction } from './Confirm';
import { usePageTitle } from '../../shared/lib/usePageTitle';

const LEVELS = [1, 2, 3, 4];

/**
 * DEC-141 : liens de formation et de ressources par niveau. Un vendeur abonné voit ceux de son
 * niveau et des niveaux inférieurs, et les ouvre d'un clic.
 */
export function AdminTrainingPage() {
  usePageTitle('Formations');
  const [links, setLinks] = useState<AdminTrainingLink[] | null>(null);
  const [notice, setNotice] = useState<{ tone: 'success' | 'danger'; text: string }>();
  const [level, setLevel] = useState(1);
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');

  const load = useCallback(() => {
    fetchTrainingLinksAdmin()
      .then(setLinks)
      .catch(() => setLinks([]));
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
      <h1 className={styles.title}>Formations</h1>
      <p className={styles.muted}>
        Collez le lien d’une formation (YouTube, Drive…). Les vendeurs abonnés le voient dans « Mes
        formations », pour leur niveau et les niveaux inférieurs.
      </p>
      {notice && <Notice tone={notice.tone} title={notice.text} />}

      <Card>
        <h2 className={styles.cardTitle}>Ajouter un lien</h2>
        <select
          className={styles.select}
          aria-label="Niveau du lien"
          value={level}
          onChange={(e) => setLevel(Number(e.target.value))}
        >
          {LEVELS.map((n) => (
            <option key={n} value={n}>
              Niveau {n}
            </option>
          ))}
        </select>
        <TextField label="Titre" value={title} onChange={(e) => setTitle(e.target.value)} />
        <TextField
          label="Lien (https://…)"
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
        <Button
          variant="secondary"
          onClick={() =>
            void run(
              () =>
                createTrainingLink({ level, title: title.trim(), url: url.trim() }).then(() => {
                  setTitle('');
                  setUrl('');
                }),
              `Lien ajouté au Niveau ${level}.`,
            )
          }
        >
          Ajouter
        </Button>
      </Card>

      {links === null ? (
        <p className={styles.muted}>Chargement…</p>
      ) : links.length === 0 ? (
        <p className={styles.muted}>Aucun lien pour le moment.</p>
      ) : (
        LEVELS.map((n) => {
          const rows = links.filter((l) => l.level === n);
          if (rows.length === 0) return null;
          return (
            <section key={n} aria-labelledby={`level-${n}`}>
              <h2 id={`level-${n}`} className={styles.cardTitle}>
                Niveau {n}
              </h2>
              <ul className={styles.rows}>
                {rows.map((link) => (
                  <li key={link.id} className={styles.row}>
                    <span className={styles.rowTop}>
                      <strong>{link.title}</strong>
                      <span
                        className={`${styles.pill} ${link.is_active ? styles.good : styles.bad}`}
                      >
                        {link.is_active ? 'Visible' : 'Masqué'}
                      </span>
                    </span>
                    <a
                      className={styles.rowMeta}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {link.url}
                    </a>
                    <span className={styles.tools}>
                      <Button
                        variant="secondary"
                        onClick={() =>
                          void run(
                            () => updateTrainingLink(link.id, { is_active: !link.is_active }),
                            `« ${link.title} » ${link.is_active ? 'masqué' : 'visible'}.`,
                          )
                        }
                      >
                        {link.is_active ? 'Masquer' : 'Rendre visible'}
                      </Button>
                      <ConfirmAction
                        label={`Supprimer « ${link.title} »`}
                        question={<p>Supprimer ce lien ? Les vendeurs ne le verront plus.</p>}
                        confirmLabel="Oui, supprimer"
                        onConfirm={() =>
                          run(() => deleteTrainingLink(link.id), `« ${link.title} » supprimé.`)
                        }
                      />
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          );
        })
      )}
    </div>
  );
}
