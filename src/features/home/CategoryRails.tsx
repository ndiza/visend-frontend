import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { sectionName } from '../catalog/api';
import type { CatalogSection } from '../catalog/api';
import { ProductCard } from '../catalog/ProductCard';
import type { Access } from '../seller/api';
import { subscriptionGate } from '../seller/ordering';
import styles from './HomePage.module.css';

/**
 * Produits du niveau du vendeur, rangés par catégorie (DEC-114), chacun avec son bouton
 * « Commander ». Affiché dans « Produits ADG » (choix du fondateur, 01/12/2026).
 */
export function CategoryRails({
  sections,
  access,
}: {
  sections: CatalogSection[];
  access: Access;
}) {
  return (
    <>
      {
        <>
          <nav className={styles.rayons} aria-label="Catégories">
            {sections.map((section) => (
              <a
                key={section.category?.id ?? 'autres'}
                href={`#rayon-${section.category?.id ?? 'autres'}`}
              >
                {sectionName(section.category)}
                <span>{section.count}</span>
              </a>
            ))}
          </nav>
          {sections.map((section) => {
            const key = section.category?.id ?? 'autres';
            const name = sectionName(section.category);
            return (
              <section
                key={key}
                id={`rayon-${key}`}
                className={styles.catalog}
                aria-labelledby={`titre-${key}`}
              >
                <div className={styles.sectionHead}>
                  <h2 id={`titre-${key}`}>{name}</h2>
                  {section.count > section.products.length && (
                    <Link to={`/app/catalogue?categorie=${section.category?.id ?? 'none'}`}>
                      Tout voir ({section.count})
                    </Link>
                  )}
                </div>
                <Rail label={name}>
                  {section.products.map((product) => (
                    <div key={product.id} className={styles.stripItem}>
                      <ProductCard
                        product={product}
                        canOrder={access.can_order}
                        blockedTo={subscriptionGate(access)}
                      />
                    </div>
                  ))}
                </Rail>
              </section>
            );
          })}
        </>
      }
    </>
  );
}

function Rail({ label, children }: { label: string; children: ReactNode }) {
  const strip = useRef<HTMLDivElement>(null);
  // Flèches seulement si la rangée dépasse de l'écran.
  const [overflows, setOverflows] = useState(false);

  useEffect(() => {
    const el = strip.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const check = () => setOverflows(el.scrollWidth > el.clientWidth + 4);
    const observer = new ResizeObserver(check);
    observer.observe(el);
    check();
    return () => observer.disconnect();
  }, []);

  const move = (direction: 1 | -1) =>
    strip.current?.scrollBy({
      left: direction * strip.current.clientWidth * 0.8,
      behavior: 'smooth',
    });
  return (
    <div className={styles.rail}>
      <div ref={strip} className={styles.strip}>
        {children}
      </div>
      {overflows && (
        <div className={styles.railArrows}>
          <button
            type="button"
            aria-label={`${label} : produits précédents`}
            onClick={() => move(-1)}
          >
            ←
          </button>
          <button type="button" aria-label={`${label} : produits suivants`} onClick={() => move(1)}>
            →
          </button>
        </div>
      )}
    </div>
  );
}
