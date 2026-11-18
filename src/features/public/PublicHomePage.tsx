import { useEffect, useState } from 'react';
import { Link } from 'react-router';

import { formatXof } from '../../shared/lib/money';
import { whatsappUrl } from '../../shared/lib/support';
import { Logo } from '../../shared/ui';
import { fetchPublicHome } from './api';
import type { PublicHome } from './api';
import styles from './PublicHome.module.css';

const STEPS = [
  {
    title: 'Choisissez un produit',
    text: 'Parcourez le catalogue de votre niveau, téléchargez photos et vidéos, publiez-les sur vos réseaux.',
  },
  {
    title: 'Transmettez la commande',
    text: 'Un client est intéressé : appelez-le pour confirmer, puis saisissez sa commande sur VISEND.',
  },
  {
    title: 'Touchez votre commission',
    text: 'VISEND livre, le client paie à la livraison, et votre commission vous est versée par Wave ou Orange Money.',
  },
];

const ARGUMENTS = [
  {
    title: 'Zéro stock',
    text: 'Les produits sont dans notre dépôt. Vous n’achetez rien à l’avance.',
  },
  {
    title: 'Livraison partout au Sénégal',
    text: 'Nous préparons, livrons et encaissons pour vous.',
  },
  { title: 'Commission en 24 h ouvrées', text: 'Après la livraison payée, du lundi au vendredi.' },
  {
    title: 'Aucun frais par commande',
    text: 'Votre abonnement mensuel donne accès au catalogue de votre niveau.',
  },
];

const FAQ = [
  {
    q: 'Qui peut devenir vendeur ?',
    a: 'Les particuliers comme les entreprises. Vous confirmez votre téléphone par SMS, vous envoyez une photo de votre carte d’identité et un compte Wave ou Orange Money à votre nom. Votre compte est ensuite validé par notre équipe.',
  },
  {
    q: 'Quels produits puis-je vendre ?',
    a: 'Chaque niveau donne accès aux produits dont la commission va jusqu’au prix du niveau, et à tous ceux des niveaux inférieurs.',
  },
  {
    q: 'Comment le client paie-t-il ?',
    a: 'À la livraison. Vous ne touchez jamais l’argent du client : nous l’encaissons et vous versons votre commission.',
  },
  {
    q: 'Comment est versée ma commission ?',
    a: 'Par Wave ou Orange Money, sur le compte à votre nom, dans les 24 h ouvrées (du lundi au vendredi) après la livraison payée. Il n’y a pas de montant minimum.',
  },
  {
    q: 'Et si j’oublie de renouveler mon abonnement ?',
    a: 'Nous vous prévenons 3 jours avant l’échéance et le jour même. Après l’échéance, vous avez encore 3 jours pour commander. Ensuite, vous voyez toujours le catalogue, mais vous devez renouveler pour commander. Vos commandes en cours vont à leur terme et leurs commissions sont versées.',
  },
];

/** SC-01 : accueil public, fonctionnement et tarifs. Prix et produits viennent de l'API. */
export function PublicHomePage() {
  const [data, setData] = useState<PublicHome | null>(null);
  const [failed, setFailed] = useState(false);
  const support = whatsappUrl(undefined, 'Bonjour, je voudrais en savoir plus sur VISEND.');

  useEffect(() => {
    fetchPublicHome()
      .then(setData)
      .catch(() => setFailed(true));
  }, []);

  const commissions = data?.products.map((p) => p.commission_xof) ?? [];

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Logo size={32} />
        <nav className={styles.headerLinks} aria-label="Accès">
          <Link to="/connexion" className={styles.textLink}>
            Se connecter
          </Link>
          <Link to="/inscription" className={styles.cta}>
            S’inscrire
          </Link>
        </nav>
      </header>

      <main>
        <section className={styles.hero}>
          <div className={styles.halo} aria-hidden="true" />
          <h1 className={styles.heroTitle}>Vendez sans stock, on s’occupe de tout.</h1>
          <p className={styles.lead}>
            Vous vendez nos produits sur vos réseaux. Nous stockons, livrons, encaissons, et vous
            versons votre commission.
          </p>
          <Link to="/inscription" className={styles.ctaLarge}>
            Devenir vendeur
          </Link>
        </section>

        <section className={styles.section} aria-labelledby="how">
          <h2 id="how" className={styles.sectionTitle}>
            Comment ça marche
          </h2>
          <ol className={styles.steps}>
            {STEPS.map((step, i) => (
              <li key={step.title} className={styles.step}>
                <span className={styles.stepNumber} aria-hidden="true">
                  {i + 1}
                </span>
                <div>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className={styles.section} aria-labelledby="args">
          <h2 id="args" className={styles.visuallyHidden}>
            Pourquoi VISEND
          </h2>
          <ul className={styles.args}>
            {ARGUMENTS.map((arg) => (
              <li key={arg.title}>
                <strong>{arg.title}</strong>
                <span>{arg.text}</span>
              </li>
            ))}
          </ul>
        </section>

        {failed && (
          <p className={styles.muted} role="status">
            Les tarifs et produits ne sont pas disponibles pour le moment. Réessayez plus tard.
          </p>
        )}

        {data && data.products.length > 0 && (
          <section className={styles.section} aria-labelledby="products">
            <h2 id="products" className={styles.sectionTitle}>
              Quelques produits à vendre
            </h2>
            <p className={styles.muted}>
              {commissions.length > 1
                ? `De ${formatXof(Math.min(...commissions))} à ${formatXof(Math.max(...commissions))} de commission par vente.`
                : `${formatXof(commissions[0] ?? 0)} de commission par vente.`}{' '}
              Le catalogue complet est réservé aux vendeurs.
            </p>
            <ul className={styles.products}>
              {data.products.map((p) => (
                <li key={p.id} className={styles.product}>
                  {p.image_url ? (
                    <img src={p.image_url} alt={p.name} loading="lazy" className={styles.photo} />
                  ) : (
                    <div className={styles.photo} aria-hidden="true" />
                  )}
                  <strong>{p.name}</strong>
                  <span>
                    Rapporte <b>{formatXof(p.commission_xof)}</b> par vente, dès le Niveau{' '}
                    {p.required_level}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {data && data.plans.length > 0 && (
          <section className={styles.section} aria-labelledby="plans">
            <h2 id="plans" className={styles.sectionTitle}>
              Les niveaux
            </h2>
            <p className={styles.muted}>Abonnement mensuel. Chaque niveau inclut les précédents.</p>
            <ul className={styles.plans}>
              {data.plans.map((plan) => (
                <li key={plan.level} className={styles.plan}>
                  <span className={styles.planName}>Niveau {plan.level}</span>
                  <span className={styles.planPrice}>
                    {formatXof(plan.price_xof)}
                    <small> / mois</small>
                  </span>
                  <span>Produits jusqu’à {formatXof(plan.price_xof)} de commission par vente</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className={styles.section} aria-labelledby="faq">
          <h2 id="faq" className={styles.sectionTitle}>
            Questions fréquentes
          </h2>
          <div className={styles.faq}>
            {FAQ.map((item) => (
              <details key={item.q}>
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className={styles.final}>
          <h2 className={styles.sectionTitle}>Prêt à vendre ?</h2>
          <Link to="/inscription" className={styles.ctaLarge}>
            S’inscrire
          </Link>
          {support && (
            <a href={support} className={styles.textLink} target="_blank" rel="noreferrer">
              Une question ? Écrivez-nous sur WhatsApp
            </a>
          )}
        </section>
      </main>

      <div className={styles.stickyBar}>
        <Link to="/inscription" className={styles.ctaLarge}>
          S’inscrire
        </Link>
      </div>
    </div>
  );
}
