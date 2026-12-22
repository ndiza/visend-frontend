import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import { Button, Notice } from '../../shared/ui';
import { subscriptionGate } from '../seller/ordering';
import { useSeller } from '../seller/SellerContext';
import type { Access } from '../seller/api';
import { fetchCatalogSections, fetchProducts, sectionName } from './api';
import type { CatalogSection, Category, Product } from './api';
import styles from './CatalogPage.module.css';
import { ProductCard } from './ProductCard';
import { CategoryRails } from '../home/CategoryRails';
import { usePageTitle } from '../../shared/lib/usePageTitle';

const SEARCH_DELAY_MS = 300;

/**
 * SC-12 : catalogue du vendeur. L'API ne renvoie que les produits de son niveau ; l'écran ne
 * montre ni ne nomme aucun produit d'un niveau supérieur (DEC-21, DEC-23, DEC-83).
 */
export function CatalogPage() {
  usePageTitle('Catalogue');
  const { access, me } = useSeller();
  const suspended = me.seller?.status === 'suspended';
  // Catégorie et recherche viennent aussi de l'adresse (?categorie=…, ?recherche=…) : les
  // rayons et la barre de recherche de l'accueil y mènent.
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState(() => params.get('recherche') ?? '');
  const [search, setSearch] = useState(() => (params.get('recherche') ?? '').trim());
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const category = params.get('categorie') ?? '';
  const [rayons, setRayons] = useState<(Category | null)[]>([]);
  const [sections, setSections] = useState<CatalogSection[] | null>(null);
  const [products, setProducts] = useState<Product[] | null>(null);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const request = useRef(0);

  // La recherche part 300 ms après la dernière frappe.
  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [query]);

  // Rayons qui ont des produits pour ce vendeur (mêmes règles de visibilité que la liste).
  useEffect(() => {
    if (access.level === null) return;
    fetchCatalogSections()
      .then((data) => {
        setSections(data);
        setRayons(data.map((s) => s.category));
      })
      .catch(() => setRayons([])); // la liste simple reste affichée
  }, [access.level]);

  // Sans recherche ni filtre : les produits de son niveau, rangés par catégorie. Si les rayons
  // ne se chargent pas, la liste simple reste affichée.
  const byCategory =
    !search && !category && !onlyAvailable && sections !== null && sections.length > 0
      ? sections
      : null;

  function chooseCategory(id: string) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (id) next.set('categorie', id);
        else next.delete('categorie');
        return next;
      },
      { replace: true },
    );
  }

  // Première page, à chaque changement de recherche ou de filtre. Une réponse arrivée trop
  // tard (ancienne recherche) est ignorée.
  useEffect(() => {
    if (access.level === null) return; // sans abonnement, rien à charger
    const id = ++request.current;
    fetchProducts({ search, available: onlyAvailable, category: category || undefined })
      .then((data) => {
        if (id !== request.current) return;
        setProducts(data.results);
        setCount(data.count);
        setPage(1);
        setHasMore(data.next !== null);
        setFailed(false);
      })
      .catch(() => {
        if (id === request.current) setFailed(true);
      });
  }, [search, onlyAvailable, category, attempt, access.level]);

  function loadMore() {
    const id = request.current;
    setLoadingMore(true);
    fetchProducts({
      search,
      available: onlyAvailable,
      category: category || undefined,
      page: page + 1,
    })
      .then((data) => {
        if (id !== request.current) return;
        setProducts((current) => [...(current ?? []), ...data.results]);
        setPage(page + 1);
        setHasMore(data.next !== null);
      })
      .catch(() => setFailed(true))
      .finally(() => setLoadingMore(false));
  }

  const noLevel = access.level === null;

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <h1 className={styles.title}>Catalogue</h1>
        {!noLevel && (
          <p className={styles.sub}>
            Niveau {access.level}
            {products !== null && ` · ${count} produit${count > 1 ? 's' : ''}`}
          </p>
        )}
      </header>

      <OrderingNotice access={access} />

      {noLevel ? (
        <Notice
          tone={suspended ? 'danger' : 'warning'}
          title={suspended ? 'Compte suspendu' : 'Aucun abonnement actif'}
        >
          {suspended
            ? 'Le catalogue est bloqué pendant la suspension de votre compte.'
            : 'Choisissez un niveau pour découvrir les produits que vous pouvez vendre.'}
        </Notice>
      ) : (
        <>
          <div className={styles.tools}>
            <label className={styles.search}>
              <span className={styles.visuallyHidden}>Rechercher un produit</span>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.8" />
                <path
                  d="m20 20-3.5-3.5"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
              <input
                type="search"
                placeholder="Nom du produit"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <button
              type="button"
              className={styles.chip}
              aria-pressed={onlyAvailable}
              onClick={() => setOnlyAvailable((v) => !v)}
            >
              En stock
            </button>
          </div>

          {rayons.length > 1 && (
            <div className={styles.rayons} role="group" aria-label="Catégories">
              <button
                type="button"
                className={styles.chip}
                aria-pressed={category === ''}
                onClick={() => chooseCategory('')}
              >
                Toutes
              </button>
              {rayons.map((r) => {
                const id = r?.id ?? 'none';
                return (
                  <button
                    key={id}
                    type="button"
                    className={styles.chip}
                    aria-pressed={category === id}
                    onClick={() => chooseCategory(id)}
                  >
                    {sectionName(r)}
                  </button>
                );
              })}
            </div>
          )}

          {byCategory ? (
            <CategoryRails sections={byCategory} access={access} />
          ) : failed && products === null ? (
            <div className={styles.state}>
              <p>Impossible de charger le catalogue.</p>
              <Button variant="secondary" onClick={() => setAttempt((n) => n + 1)}>
                Réessayer
              </Button>
            </div>
          ) : products === null ? (
            <div className={styles.grid} aria-busy="true" aria-label="Chargement du catalogue">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className={styles.skeleton} />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className={styles.state}>
              {search || onlyAvailable ? (
                <>
                  <p>
                    Aucun produit ne correspond
                    {search ? ` à «\u00a0${search}\u00a0»` : ' à ce filtre'}.
                  </p>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setQuery('');
                      setOnlyAvailable(false);
                    }}
                  >
                    Tout afficher
                  </Button>
                </>
              ) : (
                <p>Aucun produit pour le moment. Revenez bientôt.</p>
              )}
            </div>
          ) : (
            <>
              <div className={styles.grid}>
                {products.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    canOrder={access.can_order}
                    blockedTo={subscriptionGate(access)}
                  />
                ))}
              </div>
              {hasMore && (
                <Button variant="secondary" disabled={loadingMore} onClick={loadMore}>
                  {loadingMore ? 'Chargement…' : 'Voir plus de produits'}
                </Button>
              )}
            </>
          )}

          {access.can_upgrade && (
            <aside className={styles.upgrade}>
              <p className={styles.upgradeTitle}>
                Passez au niveau supérieur pour débloquer plus de produits
              </p>
              <Link className={styles.upgradeLink} to="/app/abonnement">
                Voir les niveaux
              </Link>
            </aside>
          )}
        </>
      )}
    </div>
  );
}

/** Pourquoi les boutons « Vendre » sont désactivés, s'ils le sont (DEC-70, DEC-73, DEC-75, DEC-80). */
function OrderingNotice({ access }: { access: Access }) {
  if (access.can_order || access.level === null) return null;
  if (access.reason === 'subscription_expired') {
    return (
      <Notice tone="danger" title="Abonnement expiré : commandes bloquées">
        Vous voyez le catalogue de votre dernier niveau.{' '}
        {/* DEC-180 : paiement en ligne, jamais WhatsApp. */}
        <Link to="/app/abonnement">Renouveler</Link>
      </Notice>
    );
  }
  if (access.reason === 'account_pending_review') {
    return (
      <Notice title="Compte en cours de vérification">
        Vous pourrez vendre ces produits dès la validation de votre compte.
      </Notice>
    );
  }
  return (
    <Notice tone="warning" title="Commandes indisponibles pour le moment">
      Consultez l’accueil pour en savoir plus.
    </Notice>
  );
}
