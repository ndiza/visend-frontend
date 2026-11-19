import { Faq, FinalBand, PageHero, PlanCards, SectionHead, Unavailable } from './blocks';
import { PRICING_FAQ } from './content';
import { Icon } from './icons';
import { usePublicHome } from './usePublicHome';
import styles from './Public.module.css';

/** Inclus dans tous les niveaux : seule la taille du catalogue change d'un niveau à l'autre. */
const INCLUDED = [
  'Photos et vidéos prêtes à publier pour chaque produit',
  'Stockage, préparation et livraison de vos commandes',
  'Encaissement à la livraison, dans Dakar et hors de Dakar',
  'Suivi de chaque commande depuis votre téléphone',
  'Commission versée par Wave ou Orange Money, sans montant minimum',
  'Aucun frais prélevé sur vos commandes',
];

/** Tarifs : les prix viennent de l'API, jamais écrits dans le code. */
export function PricingPage() {
  const { data, failed } = usePublicHome();

  return (
    <>
      <PageHero
        eyebrow="Tarifs"
        title="Un abonnement simple, aucun frais par commande."
        lead="Choisissez votre niveau selon les produits que vous voulez vendre. Plus le niveau est élevé, plus les commissions des produits peuvent être grandes."
      />

      <section aria-labelledby="levels">
        <h2 id="levels" className={styles.visuallyHidden}>
          Les niveaux
        </h2>
        {failed && <Unavailable />}
        {data && <PlanCards plans={data.plans} withCta />}
      </section>

      <section className={styles.section} aria-labelledby="rule">
        <SectionHead
          id="rule"
          title="Comment fonctionnent les niveaux"
          text="Votre niveau donne accès aux produits dont la commission va jusqu’au prix de votre abonnement, et à tous ceux des niveaux inférieurs."
        />
        <ul className={`${styles.grid} ${styles.grid2}`}>
          <li className={styles.card}>
            <span className={styles.iconBadge}>
              <Icon name="tag" />
            </span>
            <h3>Le prix du niveau fixe la commission maximale</h3>
            <p>
              Un produit qui rapporte une commission égale ou inférieure au prix de votre niveau est
              dans votre catalogue.
            </p>
          </li>
          <li className={styles.card}>
            <span className={styles.iconBadge}>
              <Icon name="box" />
            </span>
            <h3>Les niveaux s’additionnent</h3>
            <p>Au Niveau 3, vous voyez aussi tous les produits des Niveaux 1 et 2.</p>
          </li>
        </ul>
      </section>

      <section className={styles.section} aria-labelledby="included">
        <SectionHead id="included" title="Inclus dans tous les niveaux" />
        <div className={styles.card}>
          <ul className={styles.checkList}>
            {INCLUDED.map((item) => (
              <li key={item}>
                <Icon name="check" size={20} />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="pricing-faq">
        <SectionHead id="pricing-faq" title="Questions sur l’abonnement" />
        <Faq items={PRICING_FAQ} />
      </section>

      <FinalBand title="Choisissez votre niveau après votre inscription." />
    </>
  );
}
