import { useEffect, useState } from 'react';

import { formatDate } from '../../shared/lib/date';
import { formatXof } from '../../shared/lib/money';
import { Card, Notice } from '../../shared/ui';
import { fetchPublicHome } from '../public/api';
import type { PublicHome } from '../public/api';
import type { Access } from './api';
import { chooseLevelUrl, renewUrl } from './contact';
import { useSeller } from './SellerContext';
import styles from './SubscriptionPage.module.css';

const STATE_LABEL: Record<Access['subscription_state'], string> = {
  active: 'Actif',
  grace: 'Période de grâce',
  expired: 'Expiré',
  none: 'Aucun abonnement',
};

type Plan = PublicHome['plans'][number];

/**
 * Mon abonnement : tous les niveaux, celui du vendeur mis en avant (comme les autres SaaS).
 * Prix et niveau viennent de l'API ; aucune règle côté client (DEC-21, DEC-23 : un niveau
 * ouvre les produits dont la commission va jusqu'à son prix, et ceux des niveaux inférieurs).
 * En attendant le paiement en ligne, les boutons ouvrent WhatsApp avec le support (DEC-94).
 * Descendre de niveau n'est pas proposé : la règle n'est pas encore décidée (PD-03, PD-27).
 */
export function SubscriptionPage() {
  const { me, access } = useSeller();
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetchPublicHome()
      .then((home) => setPlans([...home.plans].sort((a, b) => a.level - b.level)))
      .catch(() => setFailed(true));
  }, []);

  const subscribed = access.subscription_state !== 'none' && access.level !== null;

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <h1 className={styles.title}>Mon abonnement</h1>
        <p className={styles.muted}>
          Chaque niveau ouvre son catalogue et celui des niveaux inférieurs. Aucun frais par
          commande.
        </p>
      </header>

      <Card className={styles.status}>
        <div className={styles.statusTop}>
          <span className={`${styles.pill} ${styles[access.subscription_state]}`}>
            {STATE_LABEL[access.subscription_state]}
          </span>
          {access.level !== null && <strong>Niveau {access.level}</strong>}
        </div>
        <StatusLine access={access} />
      </Card>

      {failed && (
        <Notice tone="danger" title="Impossible de charger les niveaux">
          Vérifiez votre connexion puis rechargez la page.
        </Notice>
      )}

      {plans && (
        <ol className={styles.plans} aria-label="Niveaux d’abonnement">
          {plans.map((plan) => {
            const current = subscribed && plan.level === access.level;
            const included = subscribed && access.level !== null && plan.level < access.level;
            return (
              <li
                key={plan.level}
                className={[styles.plan, current && styles.current, included && styles.included]
                  .filter(Boolean)
                  .join(' ')}
                aria-current={current ? 'true' : undefined}
              >
                {current && <span className={styles.badge}>Votre abonnement</span>}
                <h2 className={styles.planName}>Niveau {plan.level}</h2>
                <p className={styles.price}>
                  <strong>{formatXof(plan.price_xof)}</strong>
                  <span> / mois</span>
                </p>
                <ul className={styles.features}>
                  <li>Produits avec une commission jusqu’à {formatXof(plan.price_xof)}</li>
                  {plan.level === 2 && <li>Tous les produits du niveau 1</li>}
                  {plan.level > 2 && <li>Tous les produits des niveaux 1 à {plan.level - 1}</li>}
                  <li>Photos et vidéos prêtes à partager</li>
                  <li>Aucun frais par commande</li>
                </ul>
                <PlanAction
                  current={current}
                  included={included}
                  href={
                    current ? renewUrl(me, plan.level) : chooseLevelUrl(me, plan.level, subscribed)
                  }
                  label={
                    current
                      ? 'Renouveler'
                      : subscribed
                        ? `Passer au Niveau ${plan.level}`
                        : 'Choisir ce niveau'
                  }
                />
              </li>
            );
          })}
        </ol>
      )}

      <p className={styles.note}>
        Pour l’instant, votre abonnement est activé par notre équipe : le bouton vous ouvre une
        conversation WhatsApp avec votre demande.
      </p>
    </div>
  );
}

function StatusLine({ access }: { access: Access }) {
  if (access.subscription_state === 'none') {
    return (
      <p className={styles.muted}>Choisissez un niveau pour voir le catalogue et commander.</p>
    );
  }
  if (access.subscription_state === 'grace' && access.grace_until) {
    return (
      <p className={styles.muted}>
        Arrivé à échéance. Vous pouvez encore commander jusqu’au {formatDate(access.grace_until)}.
      </p>
    );
  }
  if (access.subscription_state === 'expired') {
    return (
      <p className={styles.muted}>
        {access.ends_at ? `Terminé le ${formatDate(access.ends_at)}. ` : ''}Votre catalogue reste
        visible, les commandes sont bloquées.
      </p>
    );
  }
  return access.ends_at ? (
    <p className={styles.muted}>Actif jusqu’au {formatDate(access.ends_at)}.</p>
  ) : null;
}

function PlanAction({
  current,
  included,
  href,
  label,
}: {
  current: boolean;
  included: boolean;
  href: string | null;
  label: string;
}) {
  if (included) return <p className={styles.includedText}>Inclus dans votre niveau</p>;
  if (!href) return null;
  return (
    <a
      className={current ? styles.actionSecondary : styles.action}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
    >
      {label}
    </a>
  );
}
