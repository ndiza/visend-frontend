import { Link } from 'react-router';

import { PageHero } from './blocks';
import styles from './Public.module.css';

/**
 * Mentions légales et confidentialité : le texte officiel est rédigé par le juriste avant le
 * lancement (DEC-76). En attendant, la page le dit clairement et ne contient aucun engagement
 * juridique inventé.
 */
export function LegalPage({ kind }: { kind: 'mentions' | 'confidentialite' }) {
  const isPrivacy = kind === 'confidentialite';

  return (
    <>
      <PageHero
        eyebrow="Informations légales"
        title={isPrivacy ? 'Confidentialité' : 'Mentions légales'}
        lead={
          isPrivacy
            ? 'Comment VISEND utilise et protège vos informations.'
            : 'Les informations sur l’éditeur et l’hébergeur de VISEND.'
        }
      />
      <div className={styles.prose}>
        <p className={styles.notice} role="note">
          Le texte officiel est en cours de rédaction par notre juriste. Il sera publié ici avant
          l’ouverture de la plateforme.
        </p>
        {isPrivacy && (
          <>
            <h2>Les informations que nous demandons</h2>
            <ul>
              <li>
                Vendeur : numéro de téléphone, photo de la carte d’identité, compte Wave ou Orange
                Money.
              </li>
              <li>
                Client final : nom, téléphone et adresse de livraison, saisis par le vendeur pour
                livrer la commande.
              </li>
            </ul>
            <p>
              La photo de la carte d’identité n’est visible que par l’équipe VISEND, pour vérifier
              votre compte.
            </p>
          </>
        )}
        <p>
          Voir aussi les <Link to="/conditions">conditions d’utilisation</Link>. Pour toute
          question, passez par la page <Link to="/contact">Contact</Link>.
        </p>
      </div>
    </>
  );
}
