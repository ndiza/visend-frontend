import { Accent, EngagementBand, FinalBand, IconTiles, PageHero, SectionHead } from './blocks';
import { PILLARS, TAGLINE } from './content';
import { ParcelSticker } from './Stickers';
import styles from './Public.module.css';

const COMMITMENTS = [
  {
    icon: 'clock',
    title: 'Payer vite',
    text: 'Votre commission en 24 h après l’encaissement.',
    motion: 'pulse',
  },
  {
    icon: 'shield',
    title: 'Être transparents',
    text: 'Prix, commission et étapes visibles.',
    motion: 'bounce',
  },
  {
    icon: 'headset',
    title: 'Rester joignables',
    text: 'Notre équipe répond sur WhatsApp.',
    motion: 'wiggle',
  },
] as const;

/** À propos : mission et piliers du groupe, d'après les images du fondateur (DEC-143). */
export function AboutPage() {
  return (
    <>
      <PageHero
        eyebrow="Notre mission"
        pageTitle="À propos"
        title={
          <>
            Aucun rêve ne devrait être abandonné <Accent>faute de moyens,</Accent> de formation ou
            d’accompagnement.
          </>
        }
        lead={`Access Digital Groupe : ${TAGLINE.charAt(0).toLowerCase()}${TAGLINE.slice(1)}`}
        aside={<ParcelSticker size={150} />}
      />

      <section className={styles.section} aria-labelledby="pillars">
        <SectionHead id="pillars" title="Ce que nous vous apportons" />
        <IconTiles items={PILLARS} columns={4} />
      </section>

      <section className={styles.section} aria-labelledby="commitments">
        <SectionHead id="commitments" title="Nos engagements" />
        <IconTiles items={[...COMMITMENTS]} columns={3} />
        <EngagementBand />
      </section>

      <FinalBand />
    </>
  );
}
