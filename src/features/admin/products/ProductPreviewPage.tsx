import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';

import { formatXof } from '../../../shared/lib/money';
import { Notice, Spinner } from '../../../shared/ui';
import type { Product } from '../../catalog/api';
import { ProductCard } from '../../catalog/ProductCard';
import catalog from '../../catalog/CatalogPage.module.css';
import sheet from '../../catalog/ProductPage.module.css';
import { fetchAdminProduct } from '../api';
import type { AdminProduct } from '../api';
import styles from '../Admin.module.css';
import { usePageTitle } from '../../../shared/lib/usePageTitle';

/** Le produit tel que l'API vendeur le renvoie (même forme), à partir de la fiche admin. */
function asSellerProduct(p: AdminProduct): Product {
  return {
    id: p.id,
    name: p.name,
    description: p.description,
    price_xof: p.price_xof,
    commission_xof: p.commission_xof,
    stock_available: p.stock_available,
    is_available: p.stock_available > 0,
    media: p.media.map((m) => ({
      id: m.id,
      kind: m.kind,
      download_url: m.url,
      thumbnail_url: m.thumbnail_url ?? null,
      size_bytes: m.size_bytes,
    })),
  };
}

/**
 * Aperçu vendeur : la carte du catalogue et la fiche produit, telles que l'e-commerçant les
 * voit. Lecture seule (les boutons de la carte sont inactifs ici).
 */
export function ProductPreviewPage() {
  usePageTitle('Aperçu vendeur');
  const { productId = '' } = useParams();
  const [product, setProduct] = useState<AdminProduct | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetchAdminProduct(productId)
      .then(setProduct)
      .catch(() => setFailed(true));
  }, [productId]);

  if (failed) {
    return (
      <div className={styles.page}>
        <p className={styles.muted}>Impossible de charger le produit.</p>
      </div>
    );
  }
  if (!product) {
    return (
      <div className={styles.page}>
        <Spinner />
      </div>
    );
  }

  const seen = asSellerProduct(product);
  const images = seen.media.filter((m) => m.kind === 'image');
  const videos = seen.media.filter((m) => m.kind === 'video');
  return (
    <div className={styles.page}>
      <Link to={`/admin/produits/${product.id}`} className={styles.back}>
        ← Retour à la fiche
      </Link>
      <h1 className={styles.title}>Aperçu vendeur</h1>
      <Notice
        tone={product.status === 'published' ? 'info' : 'warning'}
        title={
          product.status !== 'published'
            ? 'Ce produit n’est pas publié : les vendeurs ne le voient pas encore.'
            : product.visible_from_level !== null
              ? `Visible par les vendeurs dès le Niveau ${product.visible_from_level}.`
              : 'Aucun niveau ne voit ce produit.'
        }
      />

      <section aria-labelledby="in-catalog">
        <h2 id="in-catalog" className={styles.cardTitle}>
          Dans le catalogue
        </h2>
        <div className={catalog.grid} inert>
          <ProductCard product={seen} canOrder />
        </div>
      </section>

      <section aria-labelledby="sheet">
        <h2 id="sheet" className={styles.cardTitle}>
          Fiche produit
        </h2>
        <div className={sheet.page}>
          <div className={sheet.gallery}>
            <div className={sheet.main}>
              {images[0] ? (
                <img src={images[0].download_url} alt={seen.name} />
              ) : (
                <span className={sheet.noImage}>Pas encore de photo</span>
              )}
            </div>
          </div>
          <div className={sheet.info}>
            <p className={sheet.name}>{seen.name}</p>
            <p className={sheet.price}>{formatXof(seen.price_xof)}</p>
            <div className={sheet.facts}>
              <span className={sheet.commission}>
                Votre commission <strong>{formatXof(seen.commission_xof)}</strong>
              </span>
              <span className={sheet.stock}>
                {seen.is_available ? `${seen.stock_available} en stock` : 'Rupture de stock'}
              </span>
            </div>
            {seen.description && <p className={sheet.description}>{seen.description}</p>}
          </div>
          {videos.length > 0 && (
            <div className={sheet.block}>
              <h3>Vidéos</h3>
              {videos.map((video) => (
                <figure key={video.id} className={sheet.video}>
                  {/* Comme chez le vendeur : la photo du produit en attendant la lecture. */}
                  <video
                    controls
                    preload="none"
                    src={video.download_url}
                    {...(images[0] ? { poster: images[0].download_url } : {})}
                  >
                    <track kind="captions" />
                  </video>
                </figure>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
