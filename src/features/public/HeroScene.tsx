import { Logo } from '../../shared/ui';
import { Icon } from './icons';
import type { IconName } from './icons';
import styles from './HeroScene.module.css';

/** Les carrés flottants : chacun résume une chose que la plateforme fait pour le vendeur. */
const TILES: { icon: IconName; title: string; text: string; pos: string }[] = [
  { icon: 'box', title: 'Catalogue', text: 'Prêt à vendre', pos: 't1' },
  { icon: 'cart', title: 'Commandes', text: 'Gérées pour vous', pos: 't2' },
  { icon: 'warehouse', title: 'Stockage', text: 'Et gestion du stock', pos: 't3' },
  { icon: 'bag', title: 'Préparation', text: 'Des commandes', pos: 't4' },
  { icon: 'wallet', title: 'Paiement sécurisé', text: 'Wave · Orange Money', pos: 't5' },
  { icon: 'truck', title: 'Livraison', text: 'Partout au Sénégal', pos: 't6' },
];

/**
 * L'écran du téléphone : le parcours d'une commande, tel que le vendeur le suit dans l'appli.
 * DEC-164 : aucun produit sur la page publique, donc ni photo, ni nom, ni prix d'article ici.
 */
const ORDERS: { icon: IconName; title: string; text: string }[] = [
  { icon: 'chat', title: 'Commande reçue', text: 'Partagée sur WhatsApp' },
  { icon: 'bag', title: 'Préparée', text: 'À l’entrepôt' },
  { icon: 'truck', title: 'Livrée', text: 'Paiement encaissé' },
  { icon: 'wallet', title: 'Commission', text: 'Versée sur Wave' },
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
            <p className={styles.appTitle}>Mes commandes</p>
            {ORDERS.map((order) => (
              <div key={order.title} className={styles.order}>
                <span className={styles.orderIcon}>
                  <Icon name={order.icon} size={14} />
                </span>
                <span className={styles.orderText}>
                  <strong>{order.title}</strong>
                  <small>{order.text}</small>
                </span>
                <span className={styles.orderCheck}>
                  <Icon name="check" size={12} />
                </span>
              </div>
            ))}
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
