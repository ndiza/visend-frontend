import { useEffect, useState } from 'react';
import { Link } from 'react-router';

import { formatDate, formatDay } from '../../shared/lib/date';
import { formatXof, formatXofParts } from '../../shared/lib/money';
import { fetchOrders } from '../orders/api';
import type { SellerOrder } from '../orders/api';
import { StatusBadge } from '../orders/status';
import { IconSticker, ParcelSticker } from '../public/Stickers';
import type { Motion } from '../public/Stickers';
import type { IconName } from '../public/icons';
import { Icon } from '../public/icons';
import { fetchAnnouncements, fetchSellerIndicators } from '../seller/api';
import type { Access, Announcement, SellerIndicators } from '../seller/api';
import { subscriptionGate } from '../seller/ordering';
import styles from './Dashboard.module.css';
import { Spinner } from '../../shared/ui';

/** Derniers communiqués montrés sur l'accueil. */
const NEWS_SHOWN = 3;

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
  profile,
}: {
  firstName: string;
  access: Access;
  productCount: number | null;
  /** Commissions à recevoir (DEC-82), venues du serveur. */
  dueXof: number | null;
  /** « Complétez vos informations » : étapes déjà connues du serveur. */
  profile: { label: string; done: boolean }[];
}) {
  const [kpi, setKpi] = useState<SellerIndicators | null>(null);
  const [recent, setRecent] = useState<SellerOrder[] | null>(null);
  const [news, setNews] = useState<Announcement[]>([]);

  useEffect(() => {
    fetchSellerIndicators()
      .then(setKpi)
      .catch(() => setKpi(null));
    fetchOrders({})
      .then((page) => setRecent(page.results.slice(0, 3)))
      .catch(() => setRecent([]));
    fetchAnnouncements()
      .then((rows) => setNews(rows.slice(0, NEWS_SHOWN)))
      .catch(() => setNews([]));
  }, []);

  const orderTo = subscriptionGate(access) ?? '/app/commandes/nouvelle';
  // Relecture du 08/12 (bloquant 2) : nombre et unité (« F CFA ») séparés, pour que le retour
  // à la ligne se fasse entre les deux, jamais au milieu du nombre ou de l'unité.
  const salesParts = kpi ? formatXofParts(kpi.sales_this_month_xof) : null;
  const commissionParts = kpi ? formatXofParts(kpi.commission_this_month_xof) : null;

  return (
    <div className={styles.grid}>
      <div className={styles.main}>
        <section className={styles.hero} aria-labelledby="hello">
          <div>
            <h1 id="hello" className={styles.hello}>
              Bonjour <span className={styles.name}>{firstName}</span> !{' '}
              <span className={styles.wave} aria-hidden="true">
                👋
              </span>
            </h1>
            <p className={styles.heroLead}>Bienvenue dans votre espace vendeur ADG.</p>
            <p className={styles.heroText}>
              Gérez vos produits, vos commandes, vos livraisons et développez votre business en
              toute simplicité.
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
            value={salesParts ? salesParts.amount : '…'}
            unit={salesParts?.unit}
            trend={kpi?.sales_trend_percent}
          />
          <Kpi
            icon="chart"
            label="Commission estimée"
            value={commissionParts ? commissionParts.amount : '…'}
            unit={commissionParts?.unit}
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
            <Spinner />
          ) : recent.length === 0 ? (
            <p className={styles.muted}>Aucune commande pour le moment.</p>
          ) : (
            <>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th scope="col">N° commande</th>
                    <th scope="col">Client</th>
                    <th scope="col">Produit(s)</th>
                    <th scope="col">Montant</th>
                    <th scope="col">Statut</th>
                    <th scope="col">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((order) => (
                    <tr key={order.id}>
                      <td>
                        <Link to={`/app/commandes/${order.id}`}>{order.code}</Link>
                      </td>
                      <td>{order.customer.name}</td>
                      <td>{order.items.map((i) => i.product_name).join(', ')}</td>
                      <td>{formatXof(order.totals.to_announce_xof)}</td>
                      <td>
                        <StatusBadge status={order.status} label={order.status_label} />
                      </td>
                      <td>{formatDay(order.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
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
            </>
          )}
        </section>

        <ProfileStrip steps={profile} />
      </div>

      <aside className={styles.side} aria-label="Mon abonnement et le catalogue">
        {news.length > 0 && (
          <section className={`${styles.panel} ${styles.news}`} aria-labelledby="news">
            <h2 id="news" className={styles.cardTitle}>
              <IconSticker name="megaphone" size="sm" motion="none" tone="soft" /> Communiqués ADG
            </h2>
            <ul className={styles.newsList}>
              {news.map((item) => (
                <li key={item.id}>
                  <strong>{item.title}</strong>
                  <span className={styles.newsDate}>{formatDay(item.created_at)}</span>
                  <p>{item.body}</p>
                </li>
              ))}
            </ul>
          </section>
        )}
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
  unit,
  trend,
  tone,
}: {
  icon: IconName;
  label: string;
  value: string;
  unit?: string | undefined;
  trend?: number | null | undefined;
  tone?: 'violet';
}) {
  return (
    <li className={`${styles.kpi} ${tone ? styles[tone] : ''}`}>
      <IconSticker name={icon} size="sm" motion="none" tone="soft" />
      <span className={styles.kpiLabel}>{label}</span>
      <strong className={styles.kpiValue}>
        {value}
        {unit && ' '}
        {unit && <span className={styles.kpiUnit}>{unit}</span>}
      </strong>
      {trend !== null && trend !== undefined && (
        <span
          className={`${styles.trend} ${trend < 0 ? styles.down : ''}`}
          title="Par rapport au mois dernier"
        >
          {trend >= 0 ? `↑ +${trend} %` : `↓ ${trend} %`}
          <span className={styles.visuallyHidden}> par rapport au mois dernier</span>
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

function ProfileStrip({ steps }: { steps: { label: string; done: boolean }[] }) {
  return (
    <section className={styles.strip} aria-labelledby="profile-strip">
      <IconSticker name="settings" size="sm" motion="none" tone="green" />
      <h2 id="profile-strip" className={styles.stripTitle}>
        Complétez vos informations dans{' '}
        <Link to="/app/compte" className={styles.stripLink}>
          Mon compte
        </Link>
      </h2>
      <ul className={styles.stripList}>
        {steps.map((step) => (
          <li key={step.label} className={step.done ? styles.stepDone : styles.stepTodo}>
            <Icon name={step.done ? 'check' : 'clock'} size={16} />
            {step.label}
            <span className={styles.visuallyHidden}>{step.done ? ' : fait' : ' : à faire'}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
