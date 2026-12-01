import { useEffect, useState } from 'react';
import { Link } from 'react-router';

import { fetchCatalogOverview } from './api';
import type { CatalogOverviewRow } from './api';
import styles from './Admin.module.css';
import own from './CatalogOverview.module.css';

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
  const [rows, setRows] = useState<CatalogOverviewRow[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetchCatalogOverview()
      .then(setRows)
      .catch(() => setFailed(true));
  }, []);

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Stock par catégorie</h1>
      {failed && <p className={styles.muted}>Impossible de charger les produits.</p>}
      {rows === null && !failed && <p className={styles.muted}>Chargement…</p>}
      {rows?.map((row) => {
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
                            <img src={p.image_url} alt="" className={own.thumb} loading="lazy" />
                          ) : (
                            <span className={own.thumb} aria-hidden="true" />
                          )}
                          {p.name}
                        </Link>
                      </td>
                      <td>
                        <span className={p.low_stock ? own.low : own.ok}>
                          {p.stock_available}
                          {p.stock_available === 0 ? ' · rupture' : p.low_stock ? ' · faible' : ''}
                        </span>
                      </td>
                      <td>{p.visible_from_level ? `Niveau ${p.visible_from_level}` : '—'}</td>
                      <td>{STATUS[p.status] ?? p.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </details>
        );
      })}
    </div>
  );
}
