import { useEffect, useState } from 'react';

import { Button, Card, Notice, TextField } from '../../shared/ui';
import { fetchTutorialVideoSetting, saveTutorialVideoSetting } from './api';
import styles from './Admin.module.css';

/**
 * Réglage de la vidéo de présentation (28/12/2026) : l'admin colle un lien YouTube, la vidéo
 * s'affiche pour tout le monde sur « Comment ça marche ». Un lien vide la retire.
 */
export function TutorialVideoCard() {
  const [videoId, setVideoId] = useState<string | null>(null);
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<string>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    fetchTutorialVideoSetting()
      .then((data) => setVideoId(data.video_id))
      .catch(() => undefined);
  }, []);

  async function save(next: string) {
    setBusy(true);
    setError(undefined);
    setSaved(undefined);
    try {
      const result = await saveTutorialVideoSetting(next);
      setVideoId(result.video_id);
      setUrl('');
      setSaved(
        result.video_id
          ? 'Vidéo enregistrée : elle est visible sur « Comment ça marche ».'
          : 'Vidéo retirée de « Comment ça marche ».',
      );
    } catch {
      setError('Collez le lien d’une vidéo YouTube (par exemple https://youtu.be/…).');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <h2 className={styles.cardTitle}>Vidéo de présentation</h2>
      <p className={styles.muted}>
        Publiez la vidéo sur YouTube (en « non répertoriée » si vous voulez), puis collez son lien
        ici. Elle s’affiche pour tout le monde sur la page « Comment ça marche ».
      </p>
      {saved && <Notice tone="success" title={saved} />}
      {error && <Notice tone="danger" title={error} />}
      <p className={styles.muted}>
        {videoId ? (
          <>
            Vidéo en ligne :{' '}
            <a href={`https://youtu.be/${videoId}`} target="_blank" rel="noreferrer">
              youtu.be/{videoId}
            </a>
          </>
        ) : (
          'Aucune vidéo pour le moment.'
        )}
      </p>
      <TextField
        label="Lien YouTube de la vidéo"
        type="url"
        placeholder="https://youtu.be/…"
        value={url}
        onChange={(e) => setUrl(e.target.value)}
      />
      <Button arrow aria-busy={busy} disabled={!url.trim() || busy} onClick={() => void save(url)}>
        {busy ? 'Enregistrement…' : 'Enregistrer la vidéo'}
      </Button>
      {videoId && (
        <Button variant="secondary" disabled={busy} onClick={() => void save('')}>
          Retirer la vidéo
        </Button>
      )}
    </Card>
  );
}
