import { Link } from 'react-router';

import {
  Accent,
  DeliveryRates,
  EngagementBand,
  Faq,
  FinalBand,
  IconStrip,
  IconTiles,
  PageHero,
  PlanCards,
  SectionHead,
  Unavailable,
} from './blocks';
import { INCLUDED, LEVEL_RULES, PLAN_STRIP, PRICING_FAQ } from './content';
import { usePublicHome } from './usePublicHome';
import styles from './Public.module.css';

/**
 * Relecture du 08/12 (aller-retour 2, important 4) : la réponse « Y a-t-il des frais par
 * commande ? » renvoie vers un vrai lien cliquable (pas seulement un nom de page en texte).
 * `content.ts` garde la version texte (recherche de l'aide vendeur, `HelpPage`).
 */
const PRICING_FAQ_WITH_LINK = PRICING_FAQ.map((item) =>
  item.q === 'Y a-t-il des frais par commande ?'
    ? {
        q: item.q,
        a: (
          <>
            Non : 0 F, hors abonnement mensuel. Seule exception : un refus hors de Dakar — voir les
            cas particuliers, sur la page{' '}
            <Link to="/comment-ca-marche#cases">Comment ça marche</Link>.
          </>
        ),
      }
    : item,
);

/** Tarifs : prix des niveaux venant de l'API, avantages et livraison d'après les images (DEC-143). */
export function PricingPage() {
  const { data, failed } = usePublicHome();

  return (
    <>
      <PageHero
        eyebrow="Tarifs"
        title={
          <>
            Un abonnement simple, des avantages <Accent>concrets.</Accent>
          </>
        }
        lead="Choisissez le niveau qui correspond à vos objectifs."
      />

      <section aria-labelledby="levels">
        <h2 id="levels" className={styles.visuallyHidden}>
          Les niveaux
        </h2>
        {failed && <Unavailable />}
        {data && <PlanCards plans={data.plans} />}
      </section>

      <section className={styles.section} aria-label="Ce que vous offrent les niveaux">
        <IconStrip items={PLAN_STRIP} label="Ce que vous offrent les niveaux" />
      </section>

      <section className={styles.section} aria-labelledby="rule">
        <SectionHead
          id="rule"
          title={
            <>
              Comment fonctionnent <Accent>les niveaux ?</Accent>
            </>
          }
        />
        <IconTiles items={LEVEL_RULES} columns={2} />
      </section>

      <section className={styles.section} aria-labelledby="included">
        <SectionHead
          id="included"
          title={
            <>
              Inclus dans <Accent>tous les niveaux</Accent>
            </>
          }
        />
        <IconTiles items={INCLUDED} columns={3} />
        <EngagementBand />
      </section>

      <section id="livraison" className={styles.section} aria-labelledby="delivery">
        <SectionHead
          id="delivery"
          title={
            <>
              Nos tarifs de <Accent>livraison</Accent>
            </>
          }
          text="Clairs et transparents, partout au Sénégal."
        />
        <DeliveryRates />
      </section>

      <section className={styles.section} aria-labelledby="pricing-faq">
        <SectionHead id="pricing-faq" title="Questions sur l’abonnement" />
        <Faq items={PRICING_FAQ_WITH_LINK} />
      </section>

      <FinalBand title="Je choisis mon niveau" text="Après votre inscription, en quelques clics." />
    </>
  );
}
