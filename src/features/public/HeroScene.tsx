import casque from '../../assets/catalogue/casque.jpg';
import collection from '../../assets/catalogue/collection.jpg';
import ecouteurs from '../../assets/catalogue/ecouteurs.jpg';
import enceinte from '../../assets/catalogue/enceinte.jpg';
import iphone from '../../assets/catalogue/iphone.jpg';
import { Icon } from './icons';
import type { IconName } from './icons';
import styles from './HeroScene.module.css';

/** Les deux carrés du bas : paiement et livraison, ce que la plateforme fait pour le vendeur. */
const TILES: { icon: IconName; title: string; text: string; pos: string }[] = [
  { icon: 'wallet', title: 'Paiement sécurisé', text: 'Wave · Orange Money', pos: 't5' },
  { icon: 'truck', title: 'Livraison', text: 'Partout au Sénégal', pos: 't6' },
];

/**
 * L'écran du téléphone : le catalogue tel que le vendeur le voit dans l'appli, avec de vraies
 * photos de produits vendus par Access Digital Groupe (fournies par la fondatrice, 25 déc. 2026).
 * Images fixes, sans prix ni stock : aucune donnée produit ne vient de l'API ici (DEC-164).
 */
const PRODUCTS: { src: string; name: string }[] = [
  { src: enceinte, name: 'Enceinte JBL' },
  { src: casque, name: 'Casque boAt' },
  { src: ecouteurs, name: 'Écouteurs JBL' },
  { src: iphone, name: 'iPhone' },
];

/** Les produits qui « sortent » de l'écran puis flottent autour du téléphone. */
const POPS: { src: string; pos: string }[] = [
  { src: casque, pos: 'o1' },
  { src: enceinte, pos: 'o2' },
  { src: ecouteurs, pos: 'o3' },
  { src: iphone, pos: 'o4' },
];

/**
 * Illustration animée de l'accueil : téléphone incliné en 3D, produits qui sortent de l'écran
 * puis flottent autour, reflet de lumière. Entièrement en CSS (pas de vidéo), immobile si l'utilisateur a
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
              <img className={styles.banner} src={collection} alt="" />
              <div className={styles.grid}>
                {PRODUCTS.map((product) => (
                  <div key={product.name} className={styles.product}>
                    <img className={styles.productArt} src={product.src} alt="" />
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
        {POPS.map((pop) => (
          <div key={pop.pos} className={`${styles.pop} ${styles[pop.pos]}`}>
            <img src={pop.src} alt="" />
          </div>
        ))}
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
