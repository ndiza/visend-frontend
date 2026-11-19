import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';

import { formatDate, formatDay } from '../../shared/lib/date';
import { formatXof } from '../../shared/lib/money';
import { whatsappUrl } from '../../shared/lib/support';
import { Button, Card, Notice } from '../../shared/ui';
import { fetchCatalogSections, sectionName } from '../catalog/api';
import type { CatalogSection } from '../catalog/api';
import { ProductCard } from '../catalog/ProductCard';
import { fetchCommissionSummary, fetchOrderCounts } from '../seller/api';
import type { Access, CommissionSummary } from '../seller/api';
import { renewUrl, subscribeUrl, upgradeUrl } from '../seller/contact';
import { useSeller } from '../seller/SellerContext';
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
 * SC-11 : Accueil vendeur (DEC-114). En haut : bonjour, niveau, échéance et argent à recevoir
 * (DEC-82), alertes, bannière. Puis tous les produits de son niveau, rangés par catégorie,
 * chacun avec son bouton « Commander ». Les chiffres et le graphique sont dans « Activité ».
 */
export function HomePage() {
  const { me, access } = useSeller();
  const [money, setMoney] = useState<CommissionSummary | null>(null);
  const [awaiting, setAwaiting] = useState(0);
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
      .then((counts) => setAwaiting(counts.find((o) => o.status === 'awaiting_seller')?.count ?? 0))
      .catch(() => setAwaiting(0));
  }, []);

  useEffect(load, [load]);

  const firstName = (me.seller?.full_name ?? '').split(' ')[0] ?? '';
  const productCount = sections?.reduce((sum, s) => sum + s.count, 0) ?? null;
  const slides = buildSlides({ me, access, money, catalogCount: productCount });

  return (
    <div className={styles.page}>
      <div className={styles.intro}>
        <h1 className={styles.hello}>Bonjour {firstName}</h1>
        <Link to="/app/commissions" className={styles.summary}>
          <span className={`${styles.pill} ${styles[access.subscription_state]}`}>
            {STATE_LABEL[access.subscription_state]}
          </span>
          {access.level !== null && <strong>Niveau {access.level}</strong>}
          {access.ends_at && (
            <span>
              {access.subscription_state === 'expired' ? 'Terminé le ' : 'Échéance : '}
              {formatDate(access.ends_at)}
            </span>
          )}
          {money && (
            <span>
              À recevoir <strong>{formatXof(money.due_xof)}</strong>
            </span>
          )}
        </Link>
      </div>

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
                <div className={styles.strip}>
                  {section.products.map((product) => (
                    <div key={product.id} className={styles.stripItem}>
                      <ProductCard product={product} canOrder={access.can_order} />
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </>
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
