import { Accent, Faq, FinalBand, IconStrip, PageHero, SectionHead, Tracks } from './blocks';
import { SPECIAL_CASES, TRACK_PERKS } from './content';
import { CtaLink } from './CtaLink';
import { ParcelSticker } from './Stickers';
import styles from './Public.module.css';
import { TutorialVideo } from './TutorialVideo';

/** « Comment ça marche ? » : les deux parcours, sans stock ou avec son stock (DEC-143). */
export function HowItWorksPage() {
  return (
    <>
      <PageHero
        eyebrow="3 étapes simples"
        pageTitle="Comment ça marche"
        title={
          <>
            Comment ça <Accent>marche ?</Accent>
          </>
        }
        lead="Avec ou sans stock, ADG vous simplifie la vente, la gestion et la livraison."
        aside={<ParcelSticker size={150} />}
      >
        <CtaLink to="/inscription">Devenir vendeur</CtaLink>
      </PageHero>

      <TutorialVideo />

      <section aria-labelledby="journey">
        <h2 id="journey" className={styles.visuallyHidden}>
          Les deux parcours
        </h2>
        <Tracks />
      </section>

      <section className={styles.section} aria-label="Pourquoi ADG">
        <IconStrip items={TRACK_PERKS} label="Pourquoi ADG" />
      </section>

      <section className={styles.section} aria-labelledby="cases">
        <SectionHead id="cases" title="Et si… ?" />
        <Faq items={SPECIAL_CASES} />
      </section>

      <FinalBand />
    </>
  );
}
