import { Faq, FinalBand, PageHero, SectionHead } from './blocks';
import { DELIVERY_ZONES, JOURNEY, SPECIAL_CASES } from './content';
import { Icon } from './icons';
import { CtaLink } from './CtaLink';
import styles from './Public.module.css';

/** Parcours détaillé d'une vente, de l'inscription au versement de la commission. */
export function HowItWorksPage() {
  return (
    <>
      <PageHero
        eyebrow="Comment ça marche"
        title="De la publication à la commission."
        lead="Vous trouvez le client. Nous faisons le reste : stock, colis, livraison, encaissement et versement de votre commission."
      >
        <CtaLink to="/inscription">Devenir vendeur</CtaLink>
      </PageHero>

      <section aria-labelledby="journey">
        <h2 id="journey" className={styles.visuallyHidden}>
          Le parcours
        </h2>
        <ol className={styles.timeline}>
          {JOURNEY.map((step, i) => (
            <li key={step.title} className={styles.timelineItem}>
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

      <section className={styles.section} aria-labelledby="zones">
        <SectionHead
          id="zones"
          title="Livraison et paiement"
          text="Le client paie toujours à la réception. Vous ne touchez jamais son argent."
        />
        <ul className={`${styles.grid} ${styles.grid2}`}>
          {DELIVERY_ZONES.map((zone, i) => (
            <li
              key={zone.title}
              className={i === 0 ? styles.card : `${styles.card} ${styles.roleCardDark}`}
            >
              <h3>{zone.title}</h3>
              <ul className={styles.checkList}>
                {zone.points.map((point) => (
                  <li key={point}>
                    <Icon name="check" size={20} />
                    {point}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.section} aria-labelledby="cases">
        <SectionHead
          id="cases"
          title="Et si… ?"
          text="Les situations qu’on nous demande le plus."
        />
        <Faq items={SPECIAL_CASES} />
      </section>

      <FinalBand />
    </>
  );
}
