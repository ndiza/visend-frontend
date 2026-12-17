import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { useSeller } from '../seller/SellerContext';
import { onboardingSteps } from './onboardingSteps';
import styles from './Onboarding.module.css';

/**
 * « Bien démarrer » : guide de démarrage avec progression, comme le guide de configuration
 * des grandes plateformes. Il disparaît quand tout est fait.
 */
export function Onboarding({ orderTotal }: { orderTotal: number | null }) {
  const { me, access } = useSeller();
  const steps = onboardingSteps(me, access, orderTotal);
  const done = steps.filter((s) => s.done).length;
  if (orderTotal === null || done === steps.length) return null;

  const actions: Record<string, ReactNode> = {
    payout: <Link to="/app/compte">Ajouter mon compte</Link>,
    plan: <Link to="/app/abonnement">Voir les abonnements</Link>,
    order: access.can_order ? <Link to="/app/catalogue">Choisir un produit</Link> : null,
  };
  const next = steps.find((s) => !s.done)?.id;

  return (
    <section className={styles.guide} aria-labelledby="onboarding-title">
      <div className={styles.head}>
        <h2 id="onboarding-title" className={styles.title}>
          Bien démarrer
        </h2>
        <span className={styles.count}>
          {done} sur {steps.length}
        </span>
      </div>
      <div
        className={styles.bar}
        role="progressbar"
        aria-label="Étapes faites"
        aria-valuemin={0}
        aria-valuemax={steps.length}
        aria-valuenow={done}
      >
        <span style={{ width: `${(done / steps.length) * 100}%` }} />
      </div>
      <ol className={styles.steps}>
        {steps.map((step) => (
          <li
            key={step.id}
            className={[styles.step, step.done && styles.done, step.id === next && styles.next]
              .filter(Boolean)
              .join(' ')}
          >
            <span className={styles.check} aria-hidden="true" />
            <div className={styles.body}>
              <strong>
                {step.title}
                {step.done && <span className={styles.visuallyHidden}> (fait)</span>}
              </strong>
              {!step.done && (
                <p>
                  {step.text} {actions[step.id]}
                </p>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
