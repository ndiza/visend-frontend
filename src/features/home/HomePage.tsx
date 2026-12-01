import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { formatDay } from '../../shared/lib/date';
import { whatsappUrl } from '../../shared/lib/support';
import { Button, Card, Notice } from '../../shared/ui';
import { fetchCatalogSections, sectionName } from '../catalog/api';
import type { CatalogSection } from '../catalog/api';
import { ProductCard } from '../catalog/ProductCard';
import { fetchCommissionSummary, fetchOrderCounts } from '../seller/api';
import type { CommissionSummary } from '../seller/api';
import { renewUrl } from '../seller/contact';
import { onboardingSteps } from './onboardingSteps';
import { Onboarding } from './Onboarding';
import { resendEmailConfirmation } from '../auth/api';
import { subscriptionGate } from '../seller/ordering';
import { useSeller } from '../seller/SellerContext';
import { notify } from '../../shared/ui/notify';
import { Dashboard } from './Dashboard';
import styles from './HomePage.module.css';

/**
 * SC-11 : Accueil vendeur (DEC-114). En haut : bonjour, niveau, échéance et argent à recevoir
 * (DEC-82), alertes, bannière. Puis tous les produits de son niveau, rangés par catégorie,
 * chacun avec son bouton « Commander ». Les chiffres et le graphique sont dans « Activité ».
 */
export function HomePage() {
  const { me, access } = useSeller();
  const [money, setMoney] = useState<CommissionSummary | null>(null);
  const [awaiting, setAwaiting] = useState(0);
  const [orderTotal, setOrderTotal] = useState<number | null>(null);
  const [sections, setSections] = useState<CatalogSection[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    fetchCatalogSections()
      .then((data) => {
        setSections(data);
        setFailed(false);
      })
      .catch(() => setFailed(true));
    fetchCommissionSummary()
      .then(setMoney)
      .catch(() => setMoney(null)); // le résumé reste lisible sans ce montant
    fetchOrderCounts()
      .then((counts) => {
        setAwaiting(counts.find((o) => o.status === 'awaiting_seller')?.count ?? 0);
        setOrderTotal(counts.reduce((sum, o) => sum + o.count, 0));
      })
      .catch(() => {
        setAwaiting(0);
        setOrderTotal(0); // le guide reste utile sans ce compte
      });
  }, []);

  useEffect(load, [load]);

  const firstName = (me.seller?.full_name ?? '').split(' ')[0] ?? '';

  const productCount = sections?.reduce((sum, s) => sum + s.count, 0) ?? null;

  return (
    <div className={styles.page}>
      <Dashboard
        firstName={firstName}
        access={access}
        productCount={productCount}
        dueXof={money?.due_xof ?? null}
        profile={[
          { label: 'Profil', done: me.seller?.email_verified !== false },
          { label: 'Paiements', done: me.seller?.payout_set !== false },
          { label: 'Abonnement', done: access.subscription_state === 'active' },
          { label: 'Sécurité', done: true },
        ]}
      />

      <Onboarding orderTotal={orderTotal} />

      <TodoSection
        awaiting={awaiting}
        // Pendant le chargement, ni guide ni rappels de démarrage : l'écran ne saute pas.
        guided={
          orderTotal === null || onboardingSteps(me, access, orderTotal).some((step) => !step.done)
        }
      />

      <h2 className={styles.catalogTitle}>Les produits de votre niveau</h2>

      {failed ? (
        <Card>
          <p className={styles.muted}>Impossible de charger le catalogue.</p>
          <Button variant="secondary" onClick={load}>
            Réessayer
          </Button>
        </Card>
      ) : sections === null ? (
        <p className={styles.muted} role="status">
          Chargement…
        </p>
      ) : sections.length === 0 ? (
        <Card>
          <p className={styles.empty}>Aucun produit pour votre niveau pour le moment.</p>
        </Card>
      ) : (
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
      )}
    </div>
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

/**
 * « À faire » (DEC-115), comme sur les consoles vendeur : les actions qui attendent le vendeur
 * (compte, abonnement, produit manquant), regroupées sous un seul titre.
 */
/**
 * « À faire » : alertes urgentes. Tant que le guide « Bien démarrer » est affiché, il porte
 * déjà l'e-mail, le compte de versement et le premier abonnement : pas de doublon ici.
 */
function TodoSection({ awaiting, guided }: { awaiting: number; guided: boolean }) {
  const { me, access } = useSeller();
  const hasAccount = ['pending_review', 'rejected', 'suspended'].includes(me.seller?.status ?? '');
  const needsEmail = !guided && me.seller?.email_verified === false;
  const needsPayout = !guided && me.seller?.payout_set === false;
  const hasSubscription =
    access.subscription_state === 'expired' ||
    access.subscription_state === 'grace' ||
    (!guided && access.subscription_state === 'none') ||
    access.renewal_reminder === 'today' ||
    access.renewal_reminder === 'soon';
  if (!hasAccount && !hasSubscription && !needsEmail && !needsPayout && awaiting === 0) {
    return null;
  }
  return (
    <section className={styles.todo} aria-labelledby="todo-title">
      <h2 id="todo-title" className={styles.todoTitle}>
        À faire
      </h2>
      <AccountBanner />
      {needsEmail && <EmailBanner />}
      {needsPayout && (
        <Notice tone="warning" title="Ajoutez votre compte Wave ou Orange Money">
          Il faut l’ajouter avant votre premier versement de commissions.{' '}
          <Link to="/app/compte">Ajouter mon compte</Link>
        </Notice>
      )}
      <SubscriptionBanner hideNone={guided} />
      {awaiting > 0 && (
        <Notice tone="danger" title="Un produit manque : votre choix est attendu">
          {awaiting === 1 ? 'Une commande attend' : `${awaiting} commandes attendent`} votre réponse
          : envoyer le reste ou annuler. <Link to="/app/commandes?etape=awaiting_seller">Voir</Link>
        </Notice>
      )}
    </section>
  );
}

/** E-mail pas encore confirmé (DEC-116) : le lien reçu à l'inscription, ou un nouveau. */
function EmailBanner() {
  const { me } = useSeller();
  const [sent, setSent] = useState(false);
  async function resend() {
    await resendEmailConfirmation().catch(() => undefined);
    setSent(true);
    notify('Lien de confirmation renvoyé.');
  }
  return (
    <Notice title="Confirmez votre adresse e-mail">
      Ouvrez le lien envoyé à {me.email || 'votre adresse'}.{' '}
      {sent ? (
        <span>Nouveau lien envoyé.</span>
      ) : (
        <button type="button" className={styles.linkButton} onClick={() => void resend()}>
          Renvoyer le lien
        </button>
      )}
    </Notice>
  );
}

/** Compte en attente (anciens comptes) et suspension (DEC-80). */
function AccountBanner() {
  const { me } = useSeller();
  const status = me.seller?.status;
  const note = me.seller?.review_note;
  if (status === 'pending_review') {
    return (
      <Notice title="Compte en cours de vérification">
        L’équipe Access Digital Groupe vérifie votre compte. Vous pourrez commander dès la
        validation.
      </Notice>
    );
  }
  if (status === 'rejected') {
    return (
      <Notice tone="danger" title="Votre compte n’a pas été validé">
        {note && <span>Motif : {note}.</span>}
        {whatsappUrl() && (
          <a href={whatsappUrl() ?? ''} target="_blank" rel="noopener noreferrer">
            Contactez-nous sur WhatsApp
          </a>
        )}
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
function SubscriptionBanner({ hideNone }: { hideNone: boolean }) {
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
  if (access.subscription_state === 'none' && !hideNone) {
    return (
      <Notice tone="warning" title="Aucun abonnement actif">
        Choisissez un niveau pour voir le catalogue et commander.{' '}
        <Link to="/app/abonnement">Voir les abonnements</Link>
      </Notice>
    );
  }
  return null;
}
