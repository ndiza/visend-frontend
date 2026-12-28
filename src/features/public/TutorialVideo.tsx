import { useEffect, useState } from 'react';

import { fetchTutorialVideo } from './api';
import { SectionHead } from './blocks';
import styles from './Public.module.css';

/** Seul un identifiant YouTube de 11 caractères est accepté (déjà vérifié côté serveur). */
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

/**
 * Vidéo de présentation de la plateforme, de A à Z (demande du fondateur, 28/12/2026).
 * L'admin colle le lien dans Réglages ; tant qu'il n'y en a pas, rien ne s'affiche.
 * Lecteur YouTube sans cookies publicitaires (youtube-nocookie.com), chargé à la demande.
 */
export function TutorialVideo() {
  const [videoId, setVideoId] = useState<string | null>(null);

  useEffect(() => {
    fetchTutorialVideo()
      .then((data) =>
        setVideoId(data.video_id && VIDEO_ID.test(data.video_id) ? data.video_id : null),
      )
      .catch(() => setVideoId(null));
  }, []);

  if (!videoId) return null;
  return (
    <section className={styles.section} aria-labelledby="video">
      <SectionHead
        id="video"
        eyebrow="En vidéo"
        title="Utiliser la plateforme de A à Z"
        text="De l’inscription à votre commission : tout est expliqué pas à pas."
      />
      <div className={styles.video}>
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${videoId}?rel=0`}
          title="Utiliser la plateforme Access Digital Groupe de A à Z"
          loading="lazy"
          allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
    </section>
  );
}
