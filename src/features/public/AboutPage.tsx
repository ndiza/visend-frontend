import { FinalBand, PageHero, SectionHead } from './blocks';
import { Icon } from './icons';
import type { IconName } from './icons';
import styles from './Public.module.css';

const COMMITMENTS: { icon: IconName; title: string; text: string }[] = [
  {
    icon: 'clock',
    title: 'Payer vite',
    text: 'Votre commission est versée dans les 24 h ouvrées après la livraison payée, sans montant minimum.',
  },
  {
    icon: 'shield',
    title: 'Être transparents',
    text: 'Vous voyez le prix de vente, votre commission, le stock et l’étape de chaque commande. Les éventuelles retenues sont affichées clairement.',
  },
  {
    icon: 'phone',
    title: 'Rester joignables',
    text: 'Une question, un souci sur une commande ? Notre équipe répond sur WhatsApp.',
  },
];

/** À propos : mission et engagements. Aucune donnée d'entreprise inventée. */
export function AboutPage() {
  return (
    <>
      <PageHero
        eyebrow="À propos"
        title="Permettre à chacun de vendre, sans stock."
        lead="Access Digital Groupe est une plateforme sénégalaise de dropshipping et de logistique. Nous donnons aux vendeurs des produits prêts à vendre et nous gérons tout le reste."
      />

      <section className={styles.section} aria-labelledby="why">
        <SectionHead id="why" title="Pourquoi Access Digital Groupe" />
        <div className={styles.prose}>
          <p>
            Vendre en ligne au Sénégal demande souvent d’acheter du stock, de trouver un livreur, de
            courir après l’argent du client. Beaucoup de vendeurs talentueux s’arrêtent là.
          </p>
          <p>
            Access Digital Groupe prend en charge cette partie. Les produits sont dans notre dépôt.
            Nous préparons les colis, nous livrons, nous encaissons à la livraison, et nous versons
            au vendeur sa commission. Le vendeur, lui, se concentre sur ce qu’il fait de mieux :
            trouver des clients.
          </p>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="commitments">
        <SectionHead id="commitments" title="Nos engagements" />
        <ul className={`${styles.grid} ${styles.grid2}`}>
          {COMMITMENTS.map((c) => (
            <li key={c.title} className={styles.card}>
              <span className={styles.iconBadge}>
                <Icon name={c.icon} />
              </span>
              <h3>{c.title}</h3>
              <p>{c.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <FinalBand />
    </>
  );
}
