import type { ReactNode } from 'react';

import { formatXof } from '../../shared/lib/money';
import type { PublicHome } from './api';
import { CtaLink } from './CtaLink';
import { supportLink } from './links';
import styles from './Public.module.css';

/** En-tête d'une page publique : étiquette, titre, phrase d'introduction, actions. */
export function PageHero({
  eyebrow,
  title,
  lead,
  children,
}: {
  eyebrow: string;
  title: ReactNode;
  lead: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className={styles.hero}>
      <div className={styles.heroText}>
        <div className={styles.halo} aria-hidden="true" />
        <span className={styles.eyebrow}>{eyebrow}</span>
        <h1 className={styles.title}>{title}</h1>
        <p className={styles.lead}>{lead}</p>
        {children}
      </div>
    </section>
  );
}

export function SectionHead({
  id,
  eyebrow,
  title,
  text,
}: {
  id: string;
  eyebrow?: string;
  title: string;
  text?: ReactNode;
}) {
  return (
    <div className={styles.sectionHead}>
      {eyebrow && <span className={styles.eyebrow}>{eyebrow}</span>}
      <h2 id={id} className={styles.sectionTitle}>
        {title}
      </h2>
      {text && <p className={styles.muted}>{text}</p>}
    </div>
  );
}

export function Faq({ items }: { items: readonly { q: string; a: string }[] }) {
  return (
    <div className={styles.faq}>
      {items.map((item) => (
        <details key={item.q}>
          <summary>{item.q}</summary>
          <p>{item.a}</p>
        </details>
      ))}
    </div>
  );
}

/** Les 4 niveaux et leurs prix, tels que renvoyés par l'API (aucun prix écrit en dur). */
export function PlanCards({
  plans,
  withCta = false,
}: {
  plans: PublicHome['plans'];
  withCta?: boolean;
}) {
  return (
    <ul className={styles.plans}>
      {plans.map((plan) => (
        <li key={plan.level} className={styles.plan}>
          <span className={styles.planName}>Niveau {plan.level}</span>
          <span className={styles.planPrice}>
            {formatXof(plan.price_xof)}
            <small>par mois</small>
          </span>
          <span>Produits jusqu’à {formatXof(plan.price_xof)} de commission par vente</span>
          {withCta && (
            <span className={styles.planCta}>
              <CtaLink to="/inscription">Commencer</CtaLink>
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

export function Unavailable() {
  return (
    <p className={styles.muted} role="status">
      Les tarifs et produits ne sont pas disponibles pour le moment. Réessayez plus tard.
    </p>
  );
}

/** Bandeau sombre de fin de page : inscription et contact WhatsApp. */
export function FinalBand({
  title = 'Prêt à vendre ?',
  text = 'Inscrivez-vous en quelques minutes : votre compte est actif tout de suite, puis vous choisissez votre niveau.',
}: {
  title?: string;
  text?: string;
}) {
  const support = supportLink();
  return (
    <section className={styles.band} aria-labelledby="band-title">
      <h2 id="band-title">{title}</h2>
      <p>{text}</p>
      <CtaLink to="/inscription" variant="light">
        S’inscrire
      </CtaLink>
      {support && (
        <a href={support} className={styles.bandLink} target="_blank" rel="noreferrer">
          Une question ? Écrivez-nous sur WhatsApp
        </a>
      )}
    </section>
  );
}
