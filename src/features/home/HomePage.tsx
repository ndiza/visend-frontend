import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { formatDate, formatDay } from '../../shared/lib/date';
import { formatXof } from '../../shared/lib/money';
import { whatsappUrl } from '../../shared/lib/support';
import { Button, Card, Notice } from '../../shared/ui';
import { fetchProducts } from '../catalog/api';
import type { Product } from '../catalog/api';
import { ProductCard } from '../catalog/ProductCard';
import { fetchCommissionSummary, fetchOrderCounts, fetchSellerIndicators } from '../seller/api';
import type { Access, CommissionSummary, OrderCount, SellerIndicators } from '../seller/api';
import { renewUrl, subscribeUrl, upgradeUrl } from '../seller/contact';
import { useSeller } from '../seller/SellerContext';
import { CommissionChart } from './CommissionChart';
import { HomeBanner } from './HomeBanner';
import type { Slide } from './HomeBanner';
import styles from './HomePage.module.css';

const STATE_LABEL: Record<Access['subscription_state'], string> = {
  active: 'Actif',
  grace: 'Période de grâce',
  expired: 'Expiré',
  none: 'Aucun abonnement',
};

/**
 * SC-11 : Accueil vendeur, en tableau de bord. Les alertes et l'argent d'abord (DEC-82) :
 * bannières de compte et d'abonnement, niveau et échéance toujours visibles. Puis la bannière
 * qui défile, les chiffres clés, le graphique des commissions, le catalogue de son niveau et
 * ses commandes par étape.
 */
export function HomePage() {
  const { me, access } = useSeller();
  const navigate = useNavigate();
  const [money, setMoney] = useState<CommissionSummary | null>(null);
  const [orders, setOrders] = useState<OrderCount[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [stats, setStats] = useState<SellerIndicators | null>(null);
  const [catalog, setCatalog] = useState<{ items: Product[]; count: number } | null>(null);

  const load = useCallback(() => {
    Promise.all([fetchCommissionSummary(), fetchOrderCounts()])
      .then(([summary, counts]) => {
        setMoney(summary);
        setOrders(counts);
      })
      .catch(() => setFailed(true));
    fetchSellerIndicators()
      .then(setStats)
      .catch(() => setStats(null)); // indicateurs secondaires : la page reste utilisable
    // Catalogue de son niveau (filtré par le serveur, DEC-21) : produits disponibles d'abord.
    fetchProducts({ available: true })
      .then((page) => setCatalog({ items: page.results.slice(0, 10), count: page.count }))
      .catch(() => setCatalog(null));
  }, []);

  useEffect(load, [load]);

  function retry() {
    setFailed(false);
    load();
  }

  const firstName = (me.seller?.full_name ?? '').split(' ')[0] ?? '';
  const totalOrders = orders?.reduce((sum, o) => sum + o.count, 0) ?? 0;
  const awaiting = orders?.find((o) => o.status === 'awaiting_seller')?.count ?? 0;

  const slides = buildSlides({ me, access, money, catalogCount: catalog?.count ?? null });

  return (
    <div className={styles.page}>
      <h1 className={styles.hello}>Bonjour {firstName}</h1>

      <AccountBanner />
      <SubscriptionBanner />
      {awaiting > 0 && (
        <Notice tone="danger" title="Un produit manque : votre choix est attendu">
          {awaiting === 1 ? 'Une commande attend' : `${awaiting} commandes attendent`} votre réponse
          : envoyer le reste ou annuler. <Link to="/app/commandes?etape=awaiting_seller">Voir</Link>
        </Notice>
      )}

      <HomeBanner slides={slides} />

      {failed ? (
        <Card>
          <p className={styles.muted}>Impossible de charger vos chiffres.</p>
          <Button variant="secondary" onClick={retry}>
            Réessayer
          </Button>
        </Card>
      ) : (
        <ul className={styles.kpis} aria-label="Chiffres clés">
          <li className={`${styles.kpi} ${styles.kpiStrong}`}>
            <span>Commissions à recevoir</span>
            <strong>{money ? formatXof(money.due_xof) : '…'}</strong>
          </li>
          <li className={styles.kpi}>
            <span>Déjà versé</span>
            <strong>{money ? formatXof(money.paid_xof) : '…'}</strong>
          </li>
          <li className={styles.kpi}>
            <span>Commandes ce mois-ci</span>
            <strong>{stats ? stats.orders_this_month : '…'}</strong>
          </li>
          <li className={styles.kpi}>
            <span>Livraisons réussies (30 j)</span>
            <strong>
              {stats
                ? stats.last_30_days_success_percent === null
                  ? '—'
                  : `${stats.last_30_days_success_percent} %`
                : '…'}
            </strong>
          </li>
        </ul>
      )}

      <div className={styles.grid}>
        <CommissionChart />

        <div className={styles.side}>
          <Card className={styles.plan}>
            <div className={styles.planHead}>
              <span className={styles.eyebrow}>Mon abonnement</span>
              <span className={`${styles.pill} ${styles[access.subscription_state]}`}>
                {STATE_LABEL[access.subscription_state]}
              </span>
            </div>
            {access.level !== null ? (
              <>
                <p className={styles.level}>Niveau {access.level}</p>
                {access.ends_at && (
                  <p className={styles.muted}>
                    {access.subscription_state === 'expired' ? 'Terminé le ' : 'Échéance : '}
                    {formatDate(access.ends_at)}
                    {stats &&
                      (stats.subscription_days_left ?? 0) > 0 &&
                      ` · ${stats.subscription_days_left ?? 0} jour${(stats.subscription_days_left ?? 0) > 1 ? 's' : ''} restant${(stats.subscription_days_left ?? 0) > 1 ? 's' : ''}`}
                  </p>
                )}
              </>
            ) : (
              <p className={styles.muted}>Choisissez un niveau pour accéder au catalogue.</p>
            )}
          </Card>

          {!failed && (
            <Card className={styles.money}>
              <span className={styles.eyebrow}>Mes versements</span>
              <dl className={styles.moneyRows}>
                <div>
                  <dt>Prochain versement attendu</dt>
                  <dd>
                    {money?.next_due_at ? formatDay(money.next_due_at) : 'Aucun pour le moment'}
                  </dd>
                </div>
                {money !== null && money.outstanding_charges_xof > 0 && (
                  <div>
                    <dt>Montant restant dû</dt>
                    <dd>{formatXof(money.outstanding_charges_xof)}</dd>
                  </div>
                )}
              </dl>
              {money !== null && money.outstanding_charges_xof > 0 && (
                <p className={styles.moneyNote}>
                  Retenu sur vos prochaines commissions (colis refusés hors de Dakar).
                </p>
              )}
              <Link to="/app/commissions" className={styles.more}>
                Voir mes commissions
              </Link>
            </Card>
          )}
        </div>
      </div>

      {catalog && catalog.items.length > 0 && (
        <section className={styles.catalog} aria-labelledby="catalog-title">
          <div className={styles.sectionHead}>
            <h2 id="catalog-title">Le catalogue pour vous</h2>
            <Link to="/app/catalogue">Tout voir ({catalog.count})</Link>
          </div>
          <div className={styles.strip}>
            {catalog.items.map((product) => (
              <div key={product.id} className={styles.stripItem}>
                <ProductCard product={product} canOrder={access.can_order} />
              </div>
            ))}
          </div>
        </section>
      )}

      {!failed && (
        <section className={styles.orders} aria-labelledby="orders-title">
          <div className={styles.sectionHead}>
            <h2 id="orders-title">Mes commandes</h2>
            {totalOrders > 0 && <Link to="/app/commandes">Tout voir</Link>}
          </div>
          {orders === null ? (
            <p className={styles.muted} role="status">
              Chargement…
            </p>
          ) : orders.length === 0 ? (
            <Card>
              <p className={styles.empty}>Aucune commande pour le moment.</p>
            </Card>
          ) : (
            <ul className={styles.steps}>
              {orders.map((step) => (
                <li key={step.status}>
                  <Link to={`/app/commandes?etape=${step.status}`}>
                    <span>{step.label}</span>
                    <span className={styles.count}>{step.count}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {stats && (
        <Card>
          <span className={styles.eyebrow}>Mon activité</span>
          <dl className={styles.moneyRows}>
            <div>
              <dt>Livraisons réussies (30 derniers jours)</dt>
              <dd>
                {stats.last_30_days_success_percent === null
                  ? 'Pas de livraison'
                  : `${stats.last_30_days_success_percent} % (${stats.last_30_days_delivered} sur ${stats.last_30_days_attempted})`}
              </dd>
            </div>
            <div>
              <dt>Livraisons réussies (depuis le début)</dt>
              <dd>
                {stats.delivery_success_percent === null
                  ? 'Pas encore de livraison'
                  : `${stats.delivery_success_percent} % (${stats.orders_delivered} sur ${stats.orders_attempted})`}
              </dd>
            </div>
          </dl>
        </Card>
      )}

      {access.can_order && (
        <Button arrow onClick={() => void navigate('/app/catalogue')}>
          Nouvelle commande
        </Button>
      )}
    </div>
  );
}

/**
 * Diapositives de la bannière, construites avec les données du vendeur uniquement : aucune
 * promesse ni chiffre inventé.
 */
function buildSlides({
  me,
  access,
  money,
  catalogCount,
}: {
  me: ReturnType<typeof useSeller>['me'];
  access: Access;
  money: CommissionSummary | null;
  catalogCount: number | null;
}): Slide[] {
  const slides: Slide[] = [];
  if (catalogCount && access.level !== null) {
    slides.push({
      id: 'catalogue',
      eyebrow: `Niveau ${access.level}`,
      title: `${catalogCount} produit${catalogCount > 1 ? 's' : ''} disponible${catalogCount > 1 ? 's' : ''} à vendre aujourd’hui`,
      tone: 'green',
      action: (
        <Link to="/app/catalogue" className={styles.slideLink}>
          Voir le catalogue
        </Link>
      ),
    });
  }
  if (money && money.due_xof > 0) {
    slides.push({
      id: 'argent',
      eyebrow: 'Vos commissions',
      title: `${formatXof(money.due_xof)} à recevoir`,
      tone: 'warm',
      action: (
        <Link to="/app/commissions" className={styles.slideLink}>
          Voir le détail
        </Link>
      ),
    });
  }
  const upgrade = access.can_upgrade ? upgradeUrl(me, access.level) : null;
  if (upgrade) {
    slides.push({
      id: 'niveau',
      eyebrow: 'Plus de produits',
      title: 'Passez au niveau supérieur pour vendre des produits mieux payés',
      tone: 'blue',
      action: (
        <a href={upgrade} target="_blank" rel="noopener noreferrer" className={styles.slideLink}>
          Monter de niveau
        </a>
      ),
    });
  }
  slides.push({
    id: 'astuce',
    eyebrow: 'Astuce',
    title: 'Publiez les vidéos des produits sur votre statut WhatsApp et vos réseaux',
    tone: 'green',
    action: (
      <Link to="/app/catalogue" className={styles.slideLink}>
        Télécharger les vidéos
      </Link>
    ),
  });
  return slides;
}

/** Validation du compte par l'équipe (DEC-75) et suspension (DEC-80). */
function AccountBanner() {
  const { me } = useSeller();
  const status = me.seller?.status;
  const note = me.seller?.review_note;
  if (status === 'pending_review') {
    return (
      <Notice title="Compte en cours de vérification">
        L’équipe VISEND vérifie votre pièce d’identité. Vous pourrez commander dès la validation.
      </Notice>
    );
  }
  if (status === 'rejected') {
    return (
      <Notice tone="danger" title="Votre demande a été refusée">
        {note && <span>Motif : {note}.</span>}
        <Link to="/verification-compte">Corriger mes informations</Link>
      </Notice>
    );
  }
  if (status === 'suspended') {
    const support = whatsappUrl();
    return (
      <Notice tone="danger" title="Compte suspendu">
        {note && <span>Motif : {note}.</span>}
        {support && (
          <a href={support} target="_blank" rel="noopener noreferrer">
            Contactez-nous sur WhatsApp
          </a>
        )}
      </Notice>
    );
  }
  return null;
}

/**
 * Bannières d'abonnement (DEC-70, DEC-71). En attendant le paiement en ligne, « Renouveler »
 * ouvre une conversation WhatsApp avec le support (PROPOSITION — NON VALIDÉE).
 */
function SubscriptionBanner() {
  const { me, access } = useSeller();
  const renew = renewUrl(me, access.level);
  const renewLink = renew && (
    <a href={renew} target="_blank" rel="noopener noreferrer">
      Renouveler
    </a>
  );
  const level = access.level !== null ? `Niveau ${access.level}` : '';
  if (access.subscription_state === 'expired') {
    return (
      <Notice tone="danger" title="Abonnement expiré : commandes bloquées">
        Votre catalogue reste visible. {renewLink}
      </Notice>
    );
  }
  if (access.subscription_state === 'grace' && access.grace_until) {
    return (
      <Notice tone="warning" title="Votre abonnement est arrivé à échéance">
        Vous pouvez encore commander jusqu’au {formatDay(access.grace_until)}. {renewLink}
      </Notice>
    );
  }
  if (access.renewal_reminder === 'today') {
    return (
      <Notice tone="warning" title={`Votre abonnement ${level} se termine aujourd’hui`}>
        {renewLink}
      </Notice>
    );
  }
  if (access.renewal_reminder === 'soon' && access.ends_at) {
    return (
      <Notice
        tone="warning"
        title={`Votre abonnement ${level} se termine le ${formatDay(access.ends_at)}`}
      >
        {renewLink}
      </Notice>
    );
  }
  if (access.subscription_state === 'none') {
    const subscribe = subscribeUrl(me);
    return (
      <Notice tone="warning" title="Aucun abonnement actif">
        Choisissez un niveau pour voir le catalogue et commander.{' '}
        {subscribe && (
          <a href={subscribe} target="_blank" rel="noopener noreferrer">
            Nous contacter
          </a>
        )}
      </Notice>
    );
  }
  return null;
}
