import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';

import { ApiError } from '../../shared/api/client';
import { formatXof } from '../../shared/lib/money';
import { formatSize } from '../../shared/lib/size';
import { Button } from '../../shared/ui';
import { subscriptionGate } from '../seller/ordering';
import { useSeller } from '../seller/SellerContext';
import { fetchProduct } from './api';
import type { Product, ProductMedia } from './api';
import styles from './ProductPage.module.css';
import { ShareIcon } from './ShareIcon';
import { shareProduct } from './share';
import { useSellerPhone } from './useSellerPhone';
import { usePageTitle } from '../../shared/lib/usePageTitle';

type State =
  | { kind: 'loading' }
  | { kind: 'ready'; product: Product }
  | { kind: 'missing' }
  | { kind: 'failed' };

/**
 * SC-13 : fiche produit. Galerie, vidéos chargées seulement à la demande (jusqu'à 100 Mo,
 * DEC-40), téléchargement des médias pour les partager (DEC-36), « Vendre ce produit ».
 */
export function ProductPage() {
  usePageTitle('Produit');
  const { productId = '' } = useParams();
  const { access } = useSeller();
  const sellerPhone = useSellerPhone();
  const navigate = useNavigate();
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    let active = true;
    fetchProduct(productId)
      .then((product) => {
        if (active) setState({ kind: 'ready', product });
      })
      .catch((error: unknown) => {
        if (!active) return;
        setState({
          kind: error instanceof ApiError && error.status === 404 ? 'missing' : 'failed',
        });
      });
    return () => {
      active = false;
    };
  }, [productId, attempt]);

  if (state.kind === 'loading') {
    return (
      <div className={styles.page}>
        <div className={styles.skeleton} aria-busy="true" aria-label="Chargement du produit" />
      </div>
    );
  }
  if (state.kind === 'missing') {
    return (
      <div className={styles.page}>
        <div className={styles.state}>
          <p className={styles.stateTitle}>Ce produit n’est pas disponible.</p>
          <p>Il a peut-être été retiré du catalogue.</p>
        </div>
      </div>
    );
  }
  if (state.kind === 'failed') {
    return (
      <div className={styles.page}>
        <div className={styles.state}>
          <p className={styles.stateTitle}>Impossible de charger ce produit.</p>
          <Button
            variant="secondary"
            onClick={() => {
              setState({ kind: 'loading' });
              setAttempt((n) => n + 1);
            }}
          >
            Réessayer
          </Button>
        </div>
      </div>
    );
  }

  const { product } = state;
  const images = product.media.filter((m) => m.kind === 'image');
  const videos = product.media.filter((m) => m.kind === 'video');
  const shown = images[Math.min(current, images.length - 1)];
  const sellable = access.can_order && product.is_available;
  const gate = subscriptionGate(access); // DEC-119 : ouvre « Mon abonnement »
  const blocked = !product.is_available
    ? 'Ce produit est en rupture de stock.'
    : !access.can_order
      ? access.reason === 'subscription_expired'
        ? 'Abonnement expiré : renouvelez-le pour commander.'
        : access.reason === 'account_pending_review'
          ? 'Vous pourrez commander dès la validation de votre compte.'
          : 'Les commandes sont indisponibles pour le moment.'
      : null;

  return (
    <div className={styles.page}>
      <div className={styles.gallery}>
        <div className={styles.main}>
          {shown ? (
            <img src={shown.download_url} alt={product.name} />
          ) : (
            <span className={styles.noImage}>Pas encore de photo</span>
          )}
          {!product.is_available && <span className={styles.soldOut}>Indisponible</span>}
        </div>
        {images.length > 1 && (
          <div className={styles.thumbs}>
            {images.map((image, index) => (
              <button
                key={image.id}
                type="button"
                className={styles.thumb}
                aria-label={`Image ${index + 1} sur ${images.length}`}
                aria-pressed={index === current}
                onClick={() => setCurrent(index)}
              >
                <img
                  src={image.thumbnail_url ?? image.download_url}
                  alt=""
                  loading="lazy"
                  decoding="async"
                />
              </button>
            ))}
          </div>
        )}
      </div>

      <section className={styles.info}>
        <h1 className={styles.name}>{product.name}</h1>
        <p className={styles.price}>{formatXof(product.price_xof)}</p>
        <div className={styles.facts}>
          <span className={styles.commission}>
            Votre commission <strong>{formatXof(product.commission_xof)}</strong>
          </span>
          <span className={styles.stock}>
            {product.is_available ? `${product.stock_available} en stock` : 'Rupture de stock'}
          </span>
        </div>
        {product.description && <p className={styles.description}>{product.description}</p>}
      </section>

      {videos.length > 0 && (
        <section className={styles.block} aria-labelledby="videos-title">
          <h2 id="videos-title">Vidéos</h2>
          {videos.map((video, index) => (
            <figure key={video.id} className={styles.video}>
              {/* preload="none" : rien n'est téléchargé avant que le vendeur appuie sur lecture. */}
              <video
                controls
                preload="none"
                src={video.download_url}
                {...(images[0] ? { poster: images[0].download_url } : {})}
              >
                <track kind="captions" />
              </video>
              <figcaption>
                Vidéo {videos.length > 1 ? index + 1 : ''}
                {video.size_bytes !== null && ` · ${formatSize(video.size_bytes)}`}
                {video.size_bytes !== null && video.size_bytes > 20 * 1024 * 1024 && (
                  <span> · Préférez le Wi-Fi</span>
                )}
              </figcaption>
            </figure>
          ))}
        </section>
      )}

      {product.media.length > 0 && (
        <section className={styles.block} aria-labelledby="share-title">
          <h2 id="share-title">Photos et vidéos à partager</h2>
          <p className={styles.hint}>Téléchargez-les pour les publier sur vos réseaux.</p>
          <ul className={styles.downloads}>
            {product.media.map((media) => (
              <li key={media.id}>
                <MediaLabel
                  media={media}
                  index={product.media.filter((m) => m.kind === media.kind).indexOf(media)}
                />
                <a href={media.download_url} download className={styles.download}>
                  Télécharger
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className={styles.ctaBar}>
        {blocked && <p className={styles.blocked}>{blocked}</p>}
        <div className={styles.ctaRow}>
          <button
            type="button"
            className={styles.share}
            onClick={() => void shareProduct(product, sellerPhone)}
          >
            <ShareIcon />
            Partager
          </button>
          <Button
            arrow
            disabled={!sellable && !(gate && product.is_available)}
            onClick={() => void navigate(gate ?? `/app/commandes/nouvelle?produit=${product.id}`)}
          >
            Vendre ce produit
          </Button>
        </div>
      </div>
    </div>
  );
}

function MediaLabel({ media, index }: { media: ProductMedia; index: number }) {
  return (
    <span className={styles.mediaLabel}>
      <strong>
        {media.kind === 'video' ? 'Vidéo' : 'Photo'} {index + 1}
      </strong>
      {media.size_bytes !== null && <span>{formatSize(media.size_bytes)}</span>}
    </span>
  );
}
