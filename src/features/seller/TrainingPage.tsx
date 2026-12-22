import { useEffect, useState } from 'react';
import { Link } from 'react-router';

import { Card } from '../../shared/ui';
import { fetchTrainingLinks } from './api';
import type { TrainingLink } from './api';
import { useSeller } from './SellerContext';
import styles from './SellerPages.module.css';
import { usePageTitle } from '../../shared/lib/usePageTitle';

/**
 * DEC-141 : formations et ressources de son niveau et des niveaux inférieurs. Chaque lien
 * s'ouvre dans un nouvel onglet (contenu hébergé ailleurs : YouTube, Drive…).
 */
export function TrainingPage() {
  usePageTitle('Mes formations');
  const { access } = useSeller();
  const [links, setLinks] = useState<TrainingLink[] | null>(null);

  useEffect(() => {
    fetchTrainingLinks()
      .then(setLinks)
      .catch(() => setLinks([]));
  }, []);

  const subscribed =
    access.subscription_state === 'active' || access.subscription_state === 'grace';
  const levels = [...new Set((links ?? []).map((l) => l.level))];

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Mes formations</h1>
      {links === null ? (
        <p className={styles.muted}>Chargement…</p>
      ) : links.length === 0 ? (
        <Card>
          <p className={styles.muted}>
            {subscribed
              ? 'Vos formations arrivent bientôt : notre équipe les ajoute ici.'
              : 'Les formations s’ouvrent avec votre abonnement.'}
          </p>
          {!subscribed && (
            <Link to="/app/abonnement" className={styles.link}>
              Choisir mon niveau
            </Link>
          )}
        </Card>
      ) : (
        levels.map((level) => (
          <Card key={level}>
            <h2 className={styles.subtitle}>Niveau {level}</h2>
            {links
              .filter((l) => l.level === level)
              .map((link) => (
                <a
                  key={link.id}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.link}
                >
                  {link.title}
                </a>
              ))}
          </Card>
        ))
      )}
    </div>
  );
}
