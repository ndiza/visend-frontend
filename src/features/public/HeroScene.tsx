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
 * L'écran du téléphone : le catalogue tel que le vendeur le voit dans l'appli. Illustration
 * dessinée en CSS, demandée par la fondatrice (24-25 déc. 2026) : articles types, sans prix ni
 * stock. Aucune donnée produit ne vient de l'API ici (DEC-164 reste vraie pour les données).
 */
const PRODUCTS: { icon: IconName; name: string; tone: string }[] = [
  { icon: 'bag', name: 'Sac en cuir', tone: 'p1' },
  { icon: 'clock', name: 'Montre élégante', tone: 'p2' },
  { icon: 'sparkles', name: 'Soin visage', tone: 'p3' },
  { icon: 'box', name: 'Coffret cadeau', tone: 'p4' },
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
          <div className={styles.bezel}>
            <div className={styles.screen}>
              <div className={styles.notch} />
              <div className={styles.status}>
                <span>9:41</span>
                <span className={styles.statusIcons}>
                  <i />
                  <i />
                  <i />
                  <span className={styles.battery} />
                </span>
              </div>
              <div className={styles.catHead}>
                <strong>Catalogue</strong>
                <span className={styles.catBadge}>Nouveautés</span>
              </div>
              <div className={styles.search}>
                <span className={styles.searchDot} />
                Rechercher un produit
              </div>
              <div className={styles.grid}>
                {PRODUCTS.map((product) => (
                  <div key={product.name} className={styles.product}>
                    <span className={`${styles.productArt} ${styles[product.tone]}`}>
                      <Icon name={product.icon} size={22} />
                    </span>
                    <strong>{product.name}</strong>
                    <small>Prêt à vendre</small>
                  </div>
                ))}
              </div>
              <div className={styles.share}>
                <Icon name="chat" size={12} />
                Partager sur WhatsApp
              </div>
              <div className={styles.homeBar} />
              <div className={styles.sweep} />
            </div>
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
