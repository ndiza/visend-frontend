import { Logo } from '../../shared/ui';
import { Icon } from './icons';
import type { IconName } from './icons';
import styles from './HeroScene.module.css';

/** Les carrés flottants : chacun résume une chose que la plateforme fait pour le vendeur. */
const TILES: { icon: IconName; title: string; text: string; pos: string }[] = [
  { icon: 'bag', title: 'Produits', text: 'Prêts à vendre', pos: 't1' },
  { icon: 'check', title: 'Commande', text: 'Confirmée', pos: 't2' },
  { icon: 'truck', title: 'Livraison', text: 'Partout au Sénégal', pos: 't3' },
  { icon: 'clock', title: '24 h', text: 'Pour être payé', pos: 't4' },
  { icon: 'coins', title: 'Commission', text: 'Wave · Orange Money', pos: 't5' },
  { icon: 'chart', title: 'Ventes', text: 'Suivies en direct', pos: 't6' },
];

/**
 * Illustration animée de l'accueil : téléphone incliné en 3D, carrés de verre qui flottent
 * autour, reflet de lumière. Entièrement en CSS (pas de vidéo), immobile si l'utilisateur a
 * réduit les animations. Purement décorative : le texte de la page porte le sens.
 */
export function HeroScene() {
  return (
    <div className={styles.stage} aria-hidden="true">
      <div className={styles.light} />
      <div className={styles.window} />
      <div className={styles.rig}>
        <div className={styles.phone}>
          <div className={styles.screen}>
            <div className={styles.notch} />
            <div className={styles.appTop}>
              <Logo size={22} />
            </div>
            <div className={styles.appCard}>
              <span className={styles.line} />
              <span className={`${styles.line} ${styles.lineShort}`} />
              <div className={styles.bars}>
                <i />
                <i />
                <i />
                <i />
                <i />
                <i />
              </div>
            </div>
            <div className={styles.appRow}>
              <span className={styles.thumb} />
              <span className={styles.thumb} />
            </div>
            <div className={styles.appRow}>
              <span className={styles.thumb} />
              <span className={styles.thumb} />
            </div>
            <div className={styles.sweep} />
          </div>
        </div>
        {TILES.map((tile) => (
          <div key={tile.title} className={`${styles.tile} ${styles[tile.pos]}`}>
            <span className={styles.tileIcon}>
              <Icon name={tile.icon} size={18} />
            </span>
            <strong>{tile.title}</strong>
            <small>{tile.text}</small>
          </div>
        ))}
      </div>
      <div className={styles.shadow} />
    </div>
  );
}
