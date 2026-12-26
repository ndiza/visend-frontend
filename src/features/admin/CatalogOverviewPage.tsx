import { useEffect, useState } from 'react';
import { Link } from 'react-router';

import { fetchCatalogOverview } from './api';
import type { CatalogOverviewRow } from './api';
import styles from './Admin.module.css';
import own from './CatalogOverview.module.css';
import { usePageTitle } from '../../shared/lib/usePageTitle';
import { Spinner } from '../../shared/ui';

const STATUS: Record<string, string> = {
  published: 'Publié',
  draft: 'Brouillon',
  archived: 'Archivé',
};

/**
 * Stock par catégorie : nombre de produits publiés par catégorie, puis, pour chaque produit,
 * son stock (alerte si faible) et le plus petit niveau qui le voit.
 */
export function CatalogOverviewPage() {
  usePageTitle('Stock par catégorie');
  const [rows, setRows] = useState<CatalogOverviewRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [category, setCategory] = useState('');
  const [query, setQuery] = useState('');
  const [lowOnly, setLowOnly] = useState(false);

  useEffect(() => {
    fetchCatalogOverview()
      .then(setRows)
      .catch(() => setFailed(true));
  }, []);

  // Filtres de l'écran (affichage seulement) : rayon, nom du produit, stock bas.
  const key = (row: CatalogOverviewRow) => row.category?.id ?? 'autres';
  const needle = query.trim().toLowerCase();
  const filtering = needle !== '' || lowOnly;
  const shown = (rows ?? [])
    .filter((row) => !category || key(row) === category)
    .map((row) => ({
      ...row,
      products: row.products.filter(
        (p) => (!needle || p.name.toLowerCase().includes(needle)) && (!lowOnly || p.low_stock),
      ),
    }))
    .filter((row) => !filtering || row.products.length > 0);

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Stock par catégorie</h1>
      {rows && rows.length > 0 && (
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
            aria-label="Catégorie"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="">Toutes les catégories</option>
            {rows.map((row) => (
              <option key={key(row)} value={key(row)}>
                {row.category?.name ?? 'Autres'}
              </option>
            ))}
          </select>
          <span className={styles.chips}>
            <button type="button" aria-pressed={lowOnly} onClick={() => setLowOnly((v) => !v)}>
              Stock bas seulement
            </button>
          </span>
        </div>
      )}
      {failed && <p className={styles.muted}>Impossible de charger les produits.</p>}
      {rows === null && !failed && <Spinner />}
      {rows && filtering && shown.length === 0 && (
        <p className={styles.muted}>Aucun produit ne correspond à ces filtres.</p>
      )}
      {shown.map((row) => {
        const name = row.category?.name ?? 'Autres';
        return (
          <details key={row.category?.id ?? 'autres'} className={own.group} open>
            <summary className={own.summary}>
              <strong>{name}</strong>
              <span className={own.figures}>
                <span>
                  <b>{row.published_count}</b> publié{row.published_count > 1 ? 's' : ''}
                </span>
                <span>
                  <b>{row.stock_total}</b> en stock
                </span>
              </span>
            </summary>
            {row.products.length === 0 ? (
              <p className={styles.muted}>Aucun produit.</p>
            ) : (
              <div className={own.tableWrap}>
                <table className={own.table}>
                  <thead>
                    <tr>
                      <th scope="col">Produit</th>
                      <th scope="col">Stock</th>
                      <th scope="col">Niveau</th>
                      <th scope="col">État</th>
                    </tr>
                  </thead>
                  <tbody>
                    {row.products.map((p) => (
                      <tr key={p.id}>
                        <td>
                          <Link to={`/admin/produits/${p.id}`} className={own.product}>
                            {p.image_url ? (
                              <img
                                src={p.thumbnail_url ?? p.image_url}
                                alt=""
                                className={own.thumb}
                                loading="lazy"
                                decoding="async"
                              />
                            ) : (
                              <span className={own.thumb} aria-hidden="true" />
                            )}
                            {p.name}
                          </Link>
                        </td>
                        <td>
                          <span className={p.low_stock ? own.low : own.ok}>
                            {p.stock_available}
                            {p.stock_available === 0
                              ? ' · rupture'
                              : p.low_stock
                                ? ' · faible'
                                : ''}
                          </span>
                        </td>
                        <td>{p.visible_from_level ? `Niveau ${p.visible_from_level}` : '—'}</td>
                        <td>{STATUS[p.status] ?? p.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </details>
        );
      })}
    </div>
  );
}
