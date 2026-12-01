import { useEffect, useState } from 'react';
import { Link } from 'react-router';

import { formatDate, formatDay } from '../../shared/lib/date';
import { formatXof } from '../../shared/lib/money';
import { fetchOrders } from '../orders/api';
import type { SellerOrder } from '../orders/api';
import { StatusBadge } from '../orders/status';
import { IconSticker, ParcelSticker } from '../public/Stickers';
import type { Motion } from '../public/Stickers';
import type { IconName } from '../public/icons';
import { Icon } from '../public/icons';
import { fetchSellerIndicators } from '../seller/api';
import type { Access, SellerIndicators } from '../seller/api';
import { subscriptionGate } from '../seller/ordering';
import styles from './Dashboard.module.css';

const STATE_LABEL: Record<Access['subscription_state'], string> = {
  active: 'Actif',
  trial: 'Essai gratuit',
  grace: 'Période de grâce',
  expired: 'Expiré',
  none: 'Aucun abonnement',
};

/**
 * Tableau de bord vendeur, d'après la maquette du fondateur : bonjour, chiffres du mois,
 * actions rapides, commandes récentes, abonnement et catalogue. Tous les montants viennent du
 * serveur (aucun calcul d'argent ici).
 */
export function Dashboard({
  firstName,
  access,
  productCount,
  dueXof,
}: {
  firstName: string;
  access: Access;
  productCount: number | null;
  /** Commissions à recevoir (DEC-82), venues du serveur. */
  dueXof: number | null;
}) {
  const [kpi, setKpi] = useState<SellerIndicators | null>(null);
  const [recent, setRecent] = useState<SellerOrder[] | null>(null);

  useEffect(() => {
    fetchSellerIndicators()
      .then(setKpi)
      .catch(() => setKpi(null));
    fetchOrders({})
      .then((page) => setRecent(page.results.slice(0, 3)))
      .catch(() => setRecent([]));
  }, []);

  const orderTo = subscriptionGate(access) ?? '/app/commandes/nouvelle';

  return (
    <div className={styles.grid}>
      <div className={styles.main}>
        <section className={styles.hero} aria-labelledby="hello">
          <div>
            <h1 id="hello" className={styles.hello}>
              Bonjour {firstName}{' '}
              <span className={styles.wave} aria-hidden="true">
                👋
              </span>
            </h1>
            <p className={styles.heroLead}>Bienvenue dans votre espace vendeur ADG.</p>
            <p className={styles.heroText}>
              Vos produits, vos commandes et vos gains, au même endroit.
            </p>
            {dueXof !== null && (
              <Link to="/app/commissions" className={styles.due}>
                À recevoir <strong>{formatXof(dueXof)}</strong>
              </Link>
            )}
          </div>
          <ParcelSticker size={120} className={styles.heroArt} />
        </section>

        <ul className={styles.kpis} aria-label="Chiffres du mois">
          <Kpi
            icon="cart"
            label="Commandes"
            value={kpi ? String(kpi.orders_this_month) : '…'}
            trend={kpi?.orders_trend_percent}
          />
          <Kpi
            icon="coins"
            label="Chiffre d’affaires"
            value={kpi ? formatXof(kpi.sales_this_month_xof) : '…'}
            trend={kpi?.sales_trend_percent}
          />
          <Kpi
            icon="chart"
            label="Bénéfice estimé"
            value={kpi ? formatXof(kpi.commission_this_month_xof) : '…'}
            trend={kpi?.commission_trend_percent}
          />
          <Kpi
            icon="box"
            label="Produits disponibles"
            value={productCount === null ? '…' : String(productCount)}
            tone="violet"
          />
        </ul>

        <section aria-labelledby="quick">
          <h2 id="quick" className={styles.sectionTitle}>
            Actions rapides
          </h2>
          <ul className={styles.actions}>
            <Action
              to="/app/catalogue"
              icon="box"
              motion="wiggle"
              title="Choisir des produits"
              text="Parcourir le catalogue ADG"
            />
            <Action
              to={orderTo}
              icon="cart"
              motion="bounce"
              title="Créer une commande"
              text="Pour un client"
            />
            <Action
              to="/app/commandes?etape=shipping"
              icon="truck"
              motion="drive"
              title="Suivre une livraison"
              text="Le statut de mes livraisons"
            />
            <Action
              to="/app/formations"
              icon="cap"
              motion="float"
              title="Se former"
              text="Formations et ressources"
            />
          </ul>
        </section>

        <section className={styles.panel} aria-labelledby="recent">
          <div className={styles.panelHead}>
            <h2 id="recent" className={styles.sectionTitle}>
              Mes commandes récentes
            </h2>
            <Link to="/app/commandes" className={styles.more}>
              Voir toutes <Icon name="arrowRight" size={16} />
            </Link>
          </div>
          {recent === null ? (
            <p className={styles.muted}>Chargement…</p>
          ) : recent.length === 0 ? (
            <p className={styles.muted}>Aucune commande pour le moment.</p>
          ) : (
            <ul className={styles.orders}>
              {recent.map((order) => (
                <li key={order.id}>
                  <Link to={`/app/commandes/${order.id}`} className={styles.order}>
                    <span className={styles.orderTop}>
                      <strong>{order.code}</strong>
                      <StatusBadge status={order.status} label={order.status_label} />
                    </span>
                    <span className={styles.orderMeta}>
                      {order.customer.name} · {order.items.map((i) => i.product_name).join(', ')}
                    </span>
                    <span className={styles.orderMeta}>
                      <strong>{formatXof(order.totals.to_announce_xof)}</strong> ·{' '}
                      {formatDay(order.created_at)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <aside className={styles.side} aria-label="Mon abonnement et le catalogue">
        <section className={styles.panel} aria-labelledby="my-plan">
          <div className={styles.panelHead}>
            <h2 id="my-plan" className={styles.cardTitle}>
              <IconSticker name="crown" size="sm" motion="none" tone="soft" /> Mon abonnement
            </h2>
            <span className={`${styles.state} ${styles[access.subscription_state]}`}>
              {STATE_LABEL[access.subscription_state]}
            </span>
          </div>
          {access.level !== null && <p className={styles.planName}>Niveau {access.level}</p>}
          {access.ends_at && (
            <p className={styles.muted}>
              {access.subscription_state === 'expired' ? 'Terminé le ' : 'Valide jusqu’au '}
              {formatDate(access.ends_at)}
            </p>
          )}
          <Link to="/app/abonnement" className={styles.outline}>
            Voir mon abonnement <Icon name="arrowRight" size={16} />
          </Link>
        </section>

        <section className={`${styles.panel} ${styles.promo}`} aria-labelledby="catalog-promo">
          <ParcelSticker size={110} className={styles.promoArt} />
          <h2 id="catalog-promo" className={styles.cardTitle}>
            Catalogue produits ADG
          </h2>
          <p className={styles.muted}>
            Découvrez les produits de votre niveau et lancez vos ventes.
          </p>
          <Link to="/app/catalogue" className={styles.cta}>
            Voir le catalogue <Icon name="arrowRight" size={16} />
          </Link>
        </section>
      </aside>
    </div>
  );
}

function Kpi({
  icon,
  label,
  value,
  trend,
  tone,
}: {
  icon: IconName;
  label: string;
  value: string;
  trend?: number | null | undefined;
  tone?: 'violet';
}) {
  return (
    <li className={`${styles.kpi} ${tone ? styles[tone] : ''}`}>
      <IconSticker name={icon} size="sm" motion="none" tone="soft" />
      <span className={styles.kpiLabel}>{label}</span>
      <strong className={styles.kpiValue}>{value}</strong>
      {trend !== null && trend !== undefined && (
        <span className={`${styles.trend} ${trend < 0 ? styles.down : ''}`}>
          {trend >= 0 ? '↑' : '↓'} {trend >= 0 ? '+' : ''}
          {trend} % sur un mois
        </span>
      )}
    </li>
  );
}

function Action({
  to,
  icon,
  motion,
  title,
  text,
}: {
  to: string;
  icon: IconName;
  motion: Motion;
  title: string;
  text: string;
}) {
  return (
    <li>
      <Link to={to} className={styles.action}>
        <IconSticker name={icon} motion={motion} tone="soft" />
        <strong>{title}</strong>
        <span>{text}</span>
        <span className={styles.actionArrow} aria-hidden="true">
          <Icon name="arrowRight" size={18} />
        </span>
      </Link>
    </li>
  );
}
