import { Link } from 'react-router';

import { PageHero, SectionHead } from './blocks';
import { Icon } from './icons';
import { supportLink } from './links';
import styles from './Public.module.css';

/** Contact : WhatsApp du support (même numéro que dans l'application). */
export function ContactPage() {
  const support = supportLink();

  return (
    <>
      <PageHero
        eyebrow="Contact"
        title="Une question ? Écrivez-nous."
        lead="Le plus simple est WhatsApp : un message, et notre équipe vous répond."
      >
        {support ? (
          <a href={support} className={styles.textLink} target="_blank" rel="noreferrer">
            <Icon name="chat" /> Écrire sur WhatsApp
          </a>
        ) : (
          <p className={styles.muted}>Le contact WhatsApp sera bientôt disponible.</p>
        )}
      </PageHero>

      <section className={styles.section} aria-labelledby="where">
        <SectionHead id="where" title="Vous cherchez peut-être…" />
        <ul className={`${styles.grid} ${styles.grid2}`}>
          <li className={styles.card}>
            <h3>Comment devenir vendeur</h3>
            <p>Les étapes, la livraison, le paiement et les cas particuliers.</p>
            <Link to="/comment-ca-marche" className={styles.textLink}>
              Comment ça marche
            </Link>
          </li>
          <li className={styles.card}>
            <h3>Les prix des niveaux</h3>
            <p>Ce que comprend chaque niveau et comment se passe le renouvellement.</p>
            <Link to="/tarifs" className={styles.textLink}>
              Voir les tarifs
            </Link>
          </li>
          <li className={styles.card}>
            <h3>Vous êtes déjà vendeur</h3>
            <p>Suivez vos commandes et vos commissions depuis votre espace.</p>
            <Link to="/connexion" className={styles.textLink}>
              Se connecter
            </Link>
          </li>
        </ul>
      </section>
    </>
  );
}
