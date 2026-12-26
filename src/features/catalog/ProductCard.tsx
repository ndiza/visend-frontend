import { Link, useNavigate } from 'react-router';

import { formatXof } from '../../shared/lib/money';
import { coverUrl } from './api';
import type { Product } from './api';
import styles from './CatalogPage.module.css';
import { ShareIcon } from './ShareIcon';
import { shareProduct } from './share';
import { useSellerPhone } from './useSellerPhone';

type Props = {
  product: Product;
  canOrder: boolean;
  /** DEC-119 : sans abonnement, « Commander » ouvre la page « Mon abonnement ». */
  blockedTo?: string | null;
};

/**
 * Carte produit (SC-12) : image, nom, prix de vente, commission mise en avant, stock exact
 * (DEC-66). En rupture : « Indisponible » et bouton désactivé (DEC-77).
 */
export function ProductCard({ product, canOrder, blockedTo = null }: Props) {
  const navigate = useNavigate();
  const sellerPhone = useSellerPhone();
  const cover = coverUrl(product);
  const sellable = canOrder && product.is_available;
  return (
    <article className={styles.card}>
      <button
        type="button"
        className={styles.shareButton}
        aria-label={`Partager : ${product.name}`}
        onClick={() => void shareProduct(product, sellerPhone)}
      >
        <ShareIcon size={17} />
      </button>
      <Link to={`/app/catalogue/${product.id}`} className={styles.cardLink}>
        <div className={styles.thumb}>
          {cover ? (
            <img src={cover} alt="" loading="lazy" decoding="async" />
          ) : (
            <span className={styles.noImage} aria-hidden="true">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
                <rect
                  x="3"
                  y="5"
                  width="18"
                  height="14"
                  rx="3"
                  stroke="currentColor"
                  strokeWidth="1.6"
                />
                <path d="m3 16 5-5 4 4 3-3 6 6" stroke="currentColor" strokeWidth="1.6" />
              </svg>
            </span>
          )}
          {!product.is_available && <span className={styles.soldOut}>Indisponible</span>}
          {product.media.some((m) => m.kind === 'video') && (
            <span className={styles.videoBadge}>
              <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M7 5v14l12-7z" fill="currentColor" />
              </svg>
              Vidéo
            </span>
          )}
        </div>
        <h2 className={styles.name}>{product.name}</h2>
        <p className={styles.price}>{formatXof(product.price_xof)}</p>
        <p className={styles.commission}>
          <span>Commission</span> {formatXof(product.commission_xof)}
        </p>
      </Link>
      <div className={styles.cardFoot}>
        <p className={styles.stock}>
          {product.is_available ? `${product.stock_available} en stock` : 'Rupture de stock'}
        </p>
        <button
          type="button"
          className={styles.sell}
          disabled={!sellable && !(blockedTo && product.is_available)}
          aria-label={`Commander : ${product.name}`}
          onClick={() =>
            void navigate(blockedTo ?? `/app/commandes/nouvelle?produit=${product.id}`)
          }
        >
          Commander
        </button>
      </div>
    </article>
  );
}
