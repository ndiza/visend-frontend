import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';

import { formatXof } from '../../../shared/lib/money';
import { fetchAdminProducts, fetchCategories } from '../api';
import type { AdminCategory, AdminProduct } from '../api';
import styles from '../Admin.module.css';
import { useIsStaff } from '../role';
import { CategoriesPanel } from './CategoriesPanel';
import list from './ProductList.module.css';
import { usePageTitle } from '../../../shared/lib/usePageTitle';
import { Spinner } from '../../../shared/ui';

const PRODUCT_STATUS: Record<AdminProduct['status'], [string, string | undefined]> = {
  draft: ['Brouillon', undefined],
  published: ['Publié', styles.good],
  archived: ['Archivé', styles.bad],
};

/** SC-32 : produits du catalogue, avec stock et niveau à partir duquel ils sont visibles. */
export function ProductsPage() {
  usePageTitle('Produits');
  const isStaff = useIsStaff();
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [products, setProducts] = useState<AdminProduct[] | null>(null);
  const request = useRef(0);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [reload, setReload] = useState(0);

  const loadCategories = useCallback(() => {
    fetchCategories()
      .then(setCategories)
      .catch(() => setCategories([]));
  }, []);

  useEffect(loadCategories, [loadCategories]);
  const categoryName = (id: string | null | undefined) =>
    categories.find((c) => c.id === id)?.name ?? 'Autres';

  useEffect(() => {
    const t = setTimeout(() => setSearch(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    const id = ++request.current;
    fetchAdminProducts({ status, search, category })
      .then((p) => {
        if (id === request.current) setProducts(p.results);
      })
      .catch(() => {
        if (id === request.current) setProducts([]);
      });
  }, [status, search, category, reload]);

  return (
    <div className={styles.page}>
      <div className={styles.head}>
        <h1 className={styles.title}>Produits</h1>
        <Link className={styles.textLink} to="/admin/produits/nouveau">
          + Nouveau produit
        </Link>
      </div>
      <div className={styles.tools}>
        <input
          className={styles.search}
          type="search"
          aria-label="Rechercher un produit"
          placeholder="Nom du produit"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          className={styles.select}
          aria-label="Statut"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">Tous</option>
          <option value="published">Publiés</option>
          <option value="draft">Brouillons</option>
          <option value="archived">Archivés</option>
        </select>
        <select
          className={styles.select}
          aria-label="Catégorie"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="">Toutes les catégories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
          <option value="none">Autres (sans catégorie)</option>
        </select>
      </div>
      {!isStaff && (
        <CategoriesPanel
          categories={categories}
          onChange={() => {
            loadCategories();
            setReload((n) => n + 1);
          }}
        />
      )}
      {products === null ? (
        <Spinner />
      ) : products.length === 0 ? (
        <p className={styles.state}>Aucun produit.</p>
      ) : (
        <ul className={list.list} aria-label="Produits">
          <li className={list.header} aria-hidden="true">
            <span />
            <span>Produit</span>
            <span>Prix · commission</span>
            <span>Stock</span>
            <span>Statut</span>
          </li>
          {products.map((p) => {
            const [label, tone] = PRODUCT_STATUS[p.status];
            const cover = p.media.find((m) => m.kind === 'image');
            const videos = p.media.filter((m) => m.kind === 'video').length;
            return (
              <li key={p.id}>
                <Link to={`/admin/produits/${p.id}`} className={list.row}>
                  <span className={list.thumb}>
                    {cover ? (
                      <img
                        src={cover.thumbnail_url ?? cover.url}
                        alt=""
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <span className={list.noPhoto}>Sans photo</span>
                    )}
                    {videos > 0 && <span className={list.videoBadge}>▶ {videos}</span>}
                  </span>
                  <span className={list.main}>
                    <strong>{p.name}</strong>
                    <span className={list.category}>{categoryName(p.category)}</span>
                    <small>
                      {p.visible_from_level !== null
                        ? `Visible dès le niveau ${p.visible_from_level}`
                        : 'Visible par aucun niveau'}
                    </small>
                  </span>
                  <span className={list.money}>
                    <strong>{formatXof(p.price_xof)}</strong>
                    <small>commission {formatXof(p.commission_xof)}</small>
                  </span>
                  <span
                    className={
                      p.stock_available === 0
                        ? `${list.stock} ${list.stockOut}`
                        : p.stock_available <= 5
                          ? `${list.stock} ${list.stockLow}`
                          : list.stock
                    }
                  >
                    {p.stock_available === 0 ? 'Rupture' : `${p.stock_available} en stock`}
                  </span>
                  <span className={`${styles.pill} ${tone ?? ''} ${list.status}`}>{label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
