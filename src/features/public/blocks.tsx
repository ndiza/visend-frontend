import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { formatDate } from '../../shared/lib/date';
import { formatXof, formatXofParts } from '../../shared/lib/money';
import { usePageTitle } from '../../shared/lib/usePageTitle';
import type { PublicHome } from './api';
import {
  DELIVERY_PERKS,
  DELIVERY_ZONES,
  ENGAGEMENT,
  OUTSIDE_DAKAR_PRICE,
  PLAN_DETAILS,
  TRACKS,
} from './content';
import { CtaLink } from './CtaLink';
import { Icon } from './icons';
import type { IconName } from './icons';
import type { LegalDoc } from './legalContent';
import { supportLink } from './links';
import { IconSticker, ParcelSticker, Reveal } from './Stickers';
import type { Motion } from './Stickers';
import styles from './Public.module.css';
import show from './Showcase.module.css';

/**
 * En-tête d'une page publique : étiquette, titre, phrase d'introduction, actions.
 *
 * `pageTitle` (texte simple, sans mise en forme) sert au titre d'onglet (relecture du 22/12) ;
 * à défaut, on retombe sur `eyebrow`, toujours un texte simple.
 */
export function PageHero({
  eyebrow,
  title,
  lead,
  children,
  aside,
  pageTitle,
}: {
  eyebrow: string;
  title: ReactNode;
  lead?: ReactNode;
  children?: ReactNode;
  aside?: ReactNode;
  pageTitle?: string;
}) {
  usePageTitle(pageTitle ?? eyebrow);
  return (
    <section className={`${styles.hero} ${aside ? show.heroWithAside : ''}`}>
      <div className={styles.heroText}>
        <div className={styles.halo} aria-hidden="true" />
        <span className={styles.eyebrow}>{eyebrow}</span>
        <h1 className={styles.title}>{title}</h1>
        {lead && <p className={styles.lead}>{lead}</p>}
        {children}
      </div>
      {aside}
    </section>
  );
}

/** Mot du titre en vert, souligné d'un trait de pinceau (style des images de la marque). */
export function Accent({ children }: { children: ReactNode }) {
  return (
    <span className={show.accent}>
      {children}
      <svg viewBox="0 0 200 14" preserveAspectRatio="none" aria-hidden="true">
        <path d="M3 10 C 60 3, 140 3, 197 8" pathLength={1} />
      </svg>
    </span>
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
  title: ReactNode;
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

export function Faq({ items }: { items: readonly { q: string; a: ReactNode }[] }) {
  return (
    <div className={styles.faq}>
      {items.map((item) => (
        <details key={item.q}>
          {/* Rôle explicite : <summary> agit comme un bouton (ouvre/ferme la réponse). */}
          <summary role="button">{item.q}</summary>
          <p>{item.a}</p>
        </details>
      ))}
    </div>
  );
}

type Tile = { icon: IconName; title: string; text?: string; motion?: Motion };

/** Cartes à icône animée : un titre court, au plus une ligne de texte. */
export function IconTiles({ items, columns = 3 }: { items: Tile[]; columns?: 2 | 3 | 4 }) {
  return (
    <Reveal as="ul" className={`${show.tiles} ${show[`cols${columns}`]}`}>
      {items.map((item, i) => (
        <li key={item.title} className={show.tile}>
          <IconSticker name={item.icon} motion={item.motion} tone="soft" delay={i * 0.3} />
          <div>
            <h3>{item.title}</h3>
            {item.text && <p>{item.text}</p>}
          </div>
        </li>
      ))}
    </Reveal>
  );
}

/** Bande d'icônes en ligne, séparées par un trait (bas des images de la marque). */
export function IconStrip({ items, label }: { items: Tile[]; label: string }) {
  return (
    <Reveal as="ul" className={show.strip}>
      {items.map((item, i) => (
        <li key={item.title}>
          <IconSticker
            name={item.icon}
            motion={item.motion}
            tone="green"
            size="sm"
            delay={i * 0.4}
          />
          <span>{item.title}</span>
        </li>
      ))}
      <li className={styles.visuallyHidden}>{label}</li>
    </Reveal>
  );
}

/**
 * Les 4 niveaux : prix venant de l'API, avantages et seuils des images (DEC-136, DEC-140).
 * Page publique : « Choisir ce niveau » mène à l'inscription. Espace vendeur : mêmes cartes,
 * avec ses propres boutons (`action`) et une mention au-dessus (`extra`).
 */
export function PlanCards({
  plans,
  label,
  current,
  extra,
  action,
}: {
  plans: PublicHome['plans'];
  label?: string;
  current?: number | null;
  extra?: (plan: PublicHome['plans'][number]) => ReactNode;
  action?: (plan: PublicHome['plans'][number], dark: boolean) => ReactNode;
}) {
  return (
    <Reveal as="ul" className={show.plans} label={label}>
      {plans.map((plan) => {
        const detail = PLAN_DETAILS[plan.level];
        const crown = detail?.badge === 'crown';
        const popular = detail?.badge === 'popular';
        // Relecture du 08/12 (lot L1-L3) : nombre et unité séparés (comme le Dashboard, B7), pour
        // qu'un retour à la ligne à 1280 px se fasse entre le montant et « / mois », jamais au
        // milieu du nombre ou de l'unité (`show.priceAmount`/`show.priceUnit` en `nowrap`).
        const { amount, unit } = formatXofParts(plan.price_xof);
        return (
          <li
            key={plan.level}
            className={`${show.plan} ${popular ? show.planPopular : ''} ${crown ? show.planDark : ''}`}
            aria-current={current === plan.level ? 'true' : undefined}
          >
            {popular && (
              <span className={show.ribbon}>
                <Icon name="star" size={14} /> Le plus populaire
              </span>
            )}
            {crown && (
              <span className={show.crown} aria-hidden="true">
                <IconSticker name="crown" tone="gold" size="sm" motion="wiggle" />
              </span>
            )}
            <h2 className={`${show.levelPill} ${crown ? show.levelPillGold : ''}`}>
              Niveau {plan.level}
            </h2>
            <span className={show.price}>
              <span className={show.priceAmount}>{amount}</span>{' '}
              <span className={show.priceUnit}>{unit}</span>
              <small className={show.priceMonth}> / mois</small>
            </span>
            {detail && (
              <>
                <div className={show.highlight}>
                  <IconSticker
                    name={detail.icon}
                    tone={crown ? 'light' : 'soft'}
                    size="sm"
                    motion="float"
                  />
                  <span>
                    {plan.min_commission_xof && detail.highlight.includes('{min}')
                      ? withMoney(detail.highlight, plan.min_commission_xof)
                      : detail.highlight.replace(' de {min}', '')}
                  </span>
                </div>
                {detail.intro && <p className={show.intro}>{detail.intro}</p>}
                <ul className={show.perks}>
                  {detail.perks.map((perk) => (
                    <li key={perk}>
                      <Icon name="check" size={18} />
                      {perk}
                    </li>
                  ))}
                </ul>
              </>
            )}
            {extra?.(plan)}
            <span className={show.planCta}>
              {action ? (
                action(plan, crown)
              ) : (
                <CtaLink to="/inscription" variant={crown ? 'light' : 'dark'}>
                  Choisir ce niveau
                </CtaLink>
              )}
            </span>
          </li>
        );
      })}
    </Reveal>
  );
}

/** Remplace « {min} » par le montant en gras. */
function withMoney(template: string, amount: number) {
  const [before, after] = template.split('{min}');
  return (
    <>
      {before}
      <strong>{formatXof(amount)}</strong>
      {after}
    </>
  );
}

/** Les deux parcours : sans stock, avec mon stock (3 étapes chacun). */
export function Tracks() {
  return (
    <div className={show.tracks}>
      {TRACKS.map((track) => (
        <Reveal key={track.id} className={show.track}>
          <div className={show.trackHead}>
            <IconSticker name={track.icon} tone="light" size="lg" motion="bounce" />
            <div>
              <h3>{track.title}</h3>
              <p>{track.text}</p>
              {track.badge && <span className={show.trackBadge}>{track.badge}</span>}
            </div>
          </div>
          <ol className={show.trackSteps}>
            {track.steps.map((step, i) => (
              <li key={step.title} className={show.trackStep}>
                <span className={show.stepNo} aria-hidden="true">
                  {i + 1}
                </span>
                <IconSticker name={step.icon} motion={step.motion} tone="soft" delay={i * 0.35} />
                <h4>{step.title}</h4>
                {step.text && <p>{step.text}</p>}
              </li>
            ))}
          </ol>
        </Reveal>
      ))}
    </div>
  );
}

/** « Nos tarifs de livraison » : 5 zones dans Dakar, forfait hors de Dakar (DEC-134, DEC-135). */
export function DeliveryRates() {
  return (
    <>
      <Reveal as="ul" className={show.zones}>
        {DELIVERY_ZONES.map((z, i) => (
          <li key={z.zone} className={show.zone}>
            <span className={show.zoneHead}>
              <IconSticker name="pin" tone="light" size="sm" motion="bounce" delay={i * 0.3} />
              Zone {z.zone}
            </span>
            <strong className={show.zonePrice}>{formatXof(z.price)}</strong>
            <p>{z.places}</p>
          </li>
        ))}
      </Reveal>
      <Reveal className={show.outside}>
        <span className={show.flag} aria-hidden="true">
          <i />
          <i>★</i>
          <i />
        </span>
        <div>
          <h3>Hors de Dakar</h3>
          <p>
            Dans toutes les autres régions : forfait de{' '}
            <strong>{formatXof(OUTSIDE_DAKAR_PRICE)}</strong>.
          </p>
        </div>
        <ParcelSticker size={84} className={show.outsideParcel} />
      </Reveal>
      <p className={styles.muted}>
        Payé par le client à la livraison, en plus des produits. Votre commission n’est pas touchée.
      </p>
      <IconStrip items={DELIVERY_PERKS} label="Livraison" />
    </>
  );
}

/** Bandeau vert « Notre engagement ». */
export function EngagementBand({ children }: { children?: ReactNode }) {
  return (
    <Reveal className={show.engagement}>
      <IconSticker name="star" tone="light" size="lg" motion="pulse" />
      <p>
        <strong>Notre engagement :</strong> {ENGAGEMENT}
      </p>
      {children}
    </Reveal>
  );
}

export function Unavailable() {
  return (
    <p className={styles.muted} role="status">
      Les tarifs et produits ne sont pas disponibles pour le moment. Réessayez plus tard.
    </p>
  );
}

/** Bandeau de fin de page : inscription et contact WhatsApp. */
export function FinalBand({
  title = 'Prêt à vendre ?',
  text = 'Votre compte est actif tout de suite.',
}: {
  title?: string;
  text?: string;
}) {
  const support = supportLink();
  return (
    <section className={`${styles.band} ${show.band}`} aria-labelledby="band-title">
      <ParcelSticker size={110} className={show.bandParcel} />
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

/** Lien texte vers une autre page. */
export function MoreLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className={`${styles.textLink} ${styles.sectionLink}`}>
      {children}
    </Link>
  );
}

/**
 * Texte juridique (conditions, mentions légales, confidentialité) : en-tête commun avec la date
 * de mise à jour, puis une section par article. Le contenu vient de `legalContent.tsx`, repris
 * fidèlement des textes validés par le fondateur ; ce composant ne fait que le mettre en forme.
 */
export function LegalDocument({ doc }: { doc: LegalDoc }) {
  return (
    <>
      <PageHero
        eyebrow="Informations légales"
        pageTitle={doc.title}
        title={doc.title}
        lead={doc.lead}
      >
        <p className={styles.muted}>Dernière mise à jour : {formatDate(doc.updatedAt)}</p>
      </PageHero>
      <div className={styles.prose}>
        {doc.sections.map((section) => (
          <section key={section.id} aria-labelledby={section.id}>
            <h2 id={section.id}>{section.heading}</h2>
            {section.body}
          </section>
        ))}
      </div>
    </>
  );
}
