import { Link } from 'react-router';

import { formatXof } from '../../shared/lib/money';
import { AccessPillars, BrandArc, BrandTag, FactsBand, HeroGrid } from './AccessSection';
import type { PublicHome } from './api';
import { Faq, FinalBand, SectionHead, Unavailable } from './blocks';
import { ARGUMENTS, FAQ, ROLES, STEPS } from './content';
import { CtaLink } from './CtaLink';
import { HeroScene } from './HeroScene';
import { Icon } from './icons';
import { Marquee } from './Marquee';
import { ProductCarousel } from './ProductCarousel';
import { usePublicHome } from './usePublicHome';
import styles from './Public.module.css';
import home from './PublicHome.module.css';

/** Nombre minimal de cartes dans le carrousel, pour qu'il remplisse l'écran. */
const MIN_CARDS = 6;

/** SC-01 : accueil public. Prix et produits viennent de l'API ; jamais de stock (DEC-81). */
export function PublicHomePage() {
  const { data, failed } = usePublicHome();
  const commissions = data?.products.map((p) => p.commission_xof) ?? [];
  const cheapest = data?.plans.length ? Math.min(...data.plans.map((p) => p.price_xof)) : null;

  return (
    <>
      <section className={`${styles.hero} ${home.heroSplit}`}>
        <HeroGrid />
        <div className={styles.heroText}>
          <div className={styles.halo} aria-hidden="true" />
          <BrandTag />
          <h1 className={styles.title}>
            Vendez sans stock, <span className={styles.titleAccent}>on s’occupe de tout.</span>
            <BrandArc />
          </h1>
          <div className={styles.actions}>
            <CtaLink to="/inscription">Devenir vendeur</CtaLink>
          </div>
        </div>
        <HeroScene />
      </section>

      <section className={home.ticker} aria-labelledby="args">
        <h2 id="args" className={styles.visuallyHidden}>
          Pourquoi Access Digital Groupe
        </h2>
        <Marquee label="Pourquoi Access Digital Groupe" speed={30}>
          {ARGUMENTS.map((arg) => (
            <div key={arg.title} className={home.chip}>
              <span className={home.chipIcon}>
                <Icon name={arg.icon} />
              </span>
              <strong>{arg.title}</strong>
            </div>
          ))}
        </Marquee>
      </section>

      <AccessPillars />

      <section className={styles.section} aria-labelledby="how">
        <SectionHead id="how" eyebrow="3 étapes" title="Comment ça marche" />
        <ol className={styles.steps}>
          {STEPS.map((step, i) => (
            <li key={step.title} className={`${styles.card} ${styles.hoverable}`}>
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
        <SectionHead id="roles" title="Vous vendez. Nous faisons le reste." />
        <div className={styles.roles}>
          <div className={`${styles.card} ${styles.hoverable}`}>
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
          <div className={`${styles.card} ${styles.roleCardDark} ${styles.hoverable}`}>
            <h3>Access Digital Groupe</h3>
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

      <FactsBand levels={data?.plans.length ?? null} />

      {failed && <Unavailable />}

      {data && data.products.length > 0 && (
        <section className={styles.section} aria-labelledby="products">
          <SectionHead
            id="products"
            eyebrow="Aperçu du catalogue"
            title="Quelques produits à vendre"
            text={
              commissions.length > 1
                ? `De ${formatXof(Math.min(...commissions))} à ${formatXof(Math.max(...commissions))} de commission par vente.`
                : `${formatXof(commissions[0] ?? 0)} de commission par vente.`
            }
          />
          <ProductCarousel label="Produits à vendre">
            <ProductCards products={data.products} />
          </ProductCarousel>
          <div>
            <CtaLink to="/inscription">Voir tout le catalogue</CtaLink>
          </div>
        </section>
      )}

      {cheapest !== null && data && (
        <section className={styles.section} aria-labelledby="plans">
          <div className={home.pricing}>
            <span className={styles.eyebrow}>Tarifs</span>
            <h2 id="plans" className={styles.sectionTitle}>
              {data.plans.length} niveaux d’abonnement
            </h2>
            <p className={home.pricingFrom}>
              À partir de <strong>{formatXof(cheapest)}</strong> par mois
            </p>
            <Link to="/tarifs" className={home.pulse}>
              Voir les tarifs
              <Icon name="tag" size={18} />
            </Link>
          </div>
        </section>
      )}

      <section className={styles.section} aria-labelledby="faq">
        <SectionHead id="faq" title="Questions fréquentes" />
        <Faq items={FAQ.slice(0, 3)} />
      </section>

      <FinalBand />
    </>
  );
}

/**
 * Cartes du carrousel. Si l'admin a coché peu de produits, on les répète pour remplir la
 * bande ; les répétitions sont cachées aux lecteurs d'écran.
 */
function ProductCards({ products }: { products: PublicHome['products'] }) {
  const rounds = Math.max(1, Math.ceil(MIN_CARDS / products.length));
  return (
    <>
      {Array.from({ length: rounds }, (_, round) =>
        products.map((p) => (
          <Link
            key={`${round}-${p.id}`}
            to="/inscription"
            className={home.product}
            data-card
            draggable={false}
            aria-hidden={round > 0 || undefined}
            tabIndex={round > 0 ? -1 : undefined}
          >
            <span className={home.photoWrap}>
              {p.image_url ? (
                <img
                  src={p.image_url}
                  alt={p.name}
                  loading="lazy"
                  draggable={false}
                  className={home.photo}
                />
              ) : (
                <span className={home.photo} />
              )}
              <span className={home.level}>Niveau {p.required_level}</span>
            </span>
            <strong>{p.name}</strong>
            <span>
              Rapporte <b>{formatXof(p.commission_xof)}</b> par vente, dès le Niveau{' '}
              {p.required_level}
            </span>
          </Link>
        )),
      )}
    </>
  );
}
