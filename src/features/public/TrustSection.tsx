import { Accent, SectionHead } from './blocks';
import { TRUST } from './content';
import { Reveal } from './Stickers';
import styles from './Public.module.css';
import trust from './TrustSection.module.css';

/** Cadres « À remplir » : seulement en développement, jamais en production ni en test. */
const SHOW_SLOTS = import.meta.env.DEV && import.meta.env.MODE !== 'test';

function Slot({ children }: { children: string }) {
  return (
    <li className={trust.slot}>
      <strong>À remplir</strong>
      <span>{children}</span>
    </li>
  );
}

/**
 * « Ils vendent avec nous » : preuves de confiance (nombre de vendeurs, témoignages, photos
 * de l'équipe et de l'entrepôt). Le contenu vient de `TRUST` (content.ts) et n'est jamais
 * inventé : sans contenu, la section n'est pas affichée.
 */
export function TrustSection() {
  const { sellers, testimonials, photos } = TRUST;
  const empty = sellers === null && testimonials.length === 0 && photos.length === 0;
  if (empty && !SHOW_SLOTS) return null;

  return (
    <section className={styles.section} aria-labelledby="trust">
      <SectionHead
        id="trust"
        eyebrow="Confiance"
        title={
          <>
            Ils vendent <Accent>avec nous.</Accent>
          </>
        }
      />

      {sellers !== null ? (
        <p className={trust.count}>
          <strong>{sellers.toLocaleString('fr-FR')}</strong> vendeurs actifs
        </p>
      ) : (
        SHOW_SLOTS && (
          <ul className={trust.slots}>
            <Slot>Nombre réel de vendeurs actifs (TRUST.sellers)</Slot>
          </ul>
        )
      )}

      {testimonials.length > 0 ? (
        <Reveal as="ul" className={trust.quotes}>
          {testimonials.map((t) => (
            <li key={t.name} className={styles.card}>
              <blockquote className={trust.quote}>
                <p>« {t.quote} »</p>
              </blockquote>
              <p className={trust.author}>
                <strong>{t.name}</strong>, {t.city}
              </p>
            </li>
          ))}
        </Reveal>
      ) : (
        SHOW_SLOTS && (
          <ul className={trust.slots}>
            <Slot>Témoignage d’un vendeur, avec son accord (TRUST.testimonials)</Slot>
            <Slot>Deuxième témoignage</Slot>
            <Slot>Troisième témoignage</Slot>
          </ul>
        )
      )}

      {photos.length > 0 ? (
        <Reveal as="ul" className={trust.photos}>
          {photos.map((photo) => (
            <li key={photo.src}>
              <img src={photo.src} alt={photo.alt} loading="lazy" />
            </li>
          ))}
        </Reveal>
      ) : (
        SHOW_SLOTS && (
          <ul className={trust.slots}>
            <Slot>Photo de l’équipe (TRUST.photos)</Slot>
            <Slot>Photo de l’entrepôt</Slot>
          </ul>
        )
      )}
    </section>
  );
}
