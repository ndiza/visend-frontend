import { Link } from 'react-router';

import { formatXof } from '../../shared/lib/money';
import { ARGUMENTS, AUDIENCES, FAQ, ROLES, STEPS } from './content';
import { Faq, FinalBand, PlanCards, SectionHead, Unavailable } from './blocks';
import { Icon } from './icons';
import { CtaLink } from './CtaLink';
import { usePublicHome } from './usePublicHome';
import styles from './Public.module.css';
import home from './PublicHome.module.css';

/** Étapes affichées dans le téléphone d'illustration (libellés vus par le vendeur). */
const TRACKER = [
  { label: 'Confirmée', state: 'done' },
  { label: 'En préparation', state: 'done' },
  { label: 'En livraison', state: 'done' },
  { label: 'Payée', state: 'current' },
  { label: 'Commission versée', state: 'todo' },
] as const;

/** SC-01 : accueil public. Prix et produits viennent de l'API ; jamais de stock (DEC-81). */
export function PublicHomePage() {
  const { data, failed } = usePublicHome();
  const commissions = data?.products.map((p) => p.commission_xof) ?? [];

  return (
    <>
      <section className={`${styles.hero} ${home.heroSplit}`}>
        <div className={styles.heroText}>
          <div className={styles.halo} aria-hidden="true" />
          <span className={styles.eyebrow}>Dropshipping au Sénégal, paiement à la livraison</span>
          <h1 className={styles.title}>
            Vendez sans stock, <span className={styles.titleAccent}>on s’occupe de tout.</span>
          </h1>
          <p className={styles.lead}>
            Vous vendez nos produits sur vos réseaux. Nous stockons, livrons, encaissons, et vous
            versons votre commission.
          </p>
          <div className={styles.actions}>
            <CtaLink to="/inscription">Devenir vendeur</CtaLink>
            <Link to="/comment-ca-marche" className={styles.textLink}>
              Voir comment ça marche
            </Link>
          </div>
          <ul className={styles.reassure}>
            <li>
              <Icon name="check" size={18} /> Aucun frais par commande
            </li>
            <li>
              <Icon name="check" size={18} /> Versement par Wave ou Orange Money
            </li>
          </ul>
        </div>

        <figure
          className={home.phone}
          aria-label="Exemple de suivi d’une commande dans l’espace vendeur"
        >
          <div className={home.screen}>
            <div className={home.screenTop}>
              <strong>Ma commande</strong>
              <span className={home.example}>Exemple</span>
            </div>
            <div className={home.moneyCard}>
              <span>Votre commission</span>
              <strong>À venir sous 24 h ouvrées</strong>
            </div>
            <ol className={home.tracker}>
              {TRACKER.map((step) => (
                <li key={step.label} className={home[step.state]}>
                  <span className={home.dot} aria-hidden="true" />
                  {step.label}
                </li>
              ))}
            </ol>
          </div>
          <span className={home.floatCard} aria-hidden="true">
            <Icon name="truck" size={18} /> Livré, client payé
          </span>
        </figure>
      </section>

      <section aria-labelledby="args">
        <h2 id="args" className={styles.visuallyHidden}>
          Pourquoi VISEND
        </h2>
        <ul className={home.args}>
          {ARGUMENTS.map((arg) => (
            <li key={arg.title}>
              <span className={styles.iconBadge}>
                <Icon name={arg.icon} />
              </span>
              <div>
                <strong>{arg.title}</strong>
                <span>{arg.text}</span>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.section} aria-labelledby="how">
        <SectionHead id="how" eyebrow="3 étapes" title="Comment ça marche" />
        <ol className={styles.steps}>
          {STEPS.map((step, i) => (
            <li key={step.title} className={styles.card}>
              <span className={styles.stepNumber} aria-hidden="true">
                {i + 1}
              </span>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </li>
          ))}
        </ol>
        <Link to="/comment-ca-marche" className={`${styles.textLink} ${styles.sectionLink}`}>
          Le parcours en détail
        </Link>
      </section>

      <section className={styles.section} aria-labelledby="roles">
        <SectionHead
          id="roles"
          title="Vous vendez. Nous faisons le reste."
          text="Vous vous concentrez sur ce qui rapporte : trouver des clients."
        />
        <div className={styles.roles}>
          <div className={styles.card}>
            <h3>Vous</h3>
            <ul className={styles.checkList}>
              {ROLES.seller.map((item) => (
                <li key={item}>
                  <Icon name="check" size={20} />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className={`${styles.card} ${styles.roleCardDark}`}>
            <h3>VISEND</h3>
            <ul className={styles.checkList}>
              {ROLES.visend.map((item) => (
                <li key={item}>
                  <Icon name="check" size={20} />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {failed && <Unavailable />}

      {data && data.products.length > 0 && (
        <section className={styles.section} aria-labelledby="products">
          <SectionHead
            id="products"
            eyebrow="Aperçu du catalogue"
            title="Quelques produits à vendre"
            text={
              <>
                {commissions.length > 1
                  ? `De ${formatXof(Math.min(...commissions))} à ${formatXof(Math.max(...commissions))} de commission par vente.`
                  : `${formatXof(commissions[0] ?? 0)} de commission par vente.`}{' '}
                Le catalogue complet est réservé aux vendeurs.
              </>
            }
          />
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
          <SectionHead
            id="plans"
            eyebrow="Tarifs"
            title="Les niveaux"
            text="Abonnement mensuel. Chaque niveau inclut les précédents."
          />
          <PlanCards plans={data.plans} />
          <Link to="/tarifs" className={`${styles.textLink} ${styles.sectionLink}`}>
            Tout savoir sur les tarifs
          </Link>
        </section>
      )}

      <section className={styles.section} aria-labelledby="audiences">
        <SectionHead id="audiences" title="Pour qui ?" />
        <ul className={`${styles.grid} ${styles.grid2}`}>
          {AUDIENCES.map((a) => (
            <li key={a.title} className={styles.card}>
              <h3>{a.title}</h3>
              <p>{a.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.section} aria-labelledby="faq">
        <SectionHead id="faq" title="Questions fréquentes" />
        <Faq items={FAQ} />
      </section>

      <FinalBand />
    </>
  );
}
