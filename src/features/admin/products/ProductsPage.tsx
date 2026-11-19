import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';

import { formatXof } from '../../../shared/lib/money';
import { fetchAdminProducts, fetchCategories } from '../api';
import type { AdminCategory, AdminProduct } from '../api';
import styles from '../Admin.module.css';
import { CategoriesPanel } from './CategoriesPanel';

const PRODUCT_STATUS: Record<AdminProduct['status'], [string, string | undefined]> = {
  draft: ['Brouillon', undefined],
  published: ['Publié', styles.good],
  archived: ['Archivé', styles.bad],
};

/** SC-32 : produits du catalogue, avec stock et niveau à partir duquel ils sont visibles. */
export function ProductsPage() {
  const [status, setStatus] = useState('');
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
    fetchAdminProducts({ status, search })
      .then((p) => {
        if (id === request.current) setProducts(p.results);
      })
      .catch(() => {
        if (id === request.current) setProducts([]);
      });
  }, [status, search, reload]);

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
      </div>
      <CategoriesPanel
        categories={categories}
        onChange={() => {
          loadCategories();
          setReload((n) => n + 1);
        }}
      />
      {products === null ? (
        <p className={styles.muted}>Chargement…</p>
      ) : products.length === 0 ? (
        <p className={styles.state}>Aucun produit.</p>
      ) : (
        <ul className={styles.rows}>
          {products.map((p) => {
            const [label, tone] = PRODUCT_STATUS[p.status];
            return (
              <li key={p.id}>
                <Link to={`/admin/produits/${p.id}`} className={styles.row}>
                  <span className={styles.rowTop}>
                    <strong>{p.name}</strong>
                    <span className={`${styles.pill} ${tone ?? ''}`}>{label}</span>
                  </span>
                  <span className={styles.rowMeta}>
                    {categoryName(p.category)} · {formatXof(p.price_xof)} · commission{' '}
                    {formatXof(p.commission_xof)}
                  </span>
                  <span className={p.stock_available === 0 ? styles.late : styles.rowMeta}>
                    {p.stock_available} en stock
                  </span>
                  <span className={styles.rowMeta}>
                    {p.visible_from_level !== null
                      ? `Visible dès le niveau ${p.visible_from_level}`
                      : 'Visible par aucun niveau'}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
