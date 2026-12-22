import { useState } from 'react';

import { whatsappUrl } from '../../shared/lib/support';
import { Card } from '../../shared/ui';
import { FAQ, PRICING_FAQ, SPECIAL_CASES } from '../public/content';
import { Faq } from '../public/blocks';
import { useSeller } from './SellerContext';
import styles from './HelpPage.module.css';
import { usePageTitle } from '../../shared/lib/usePageTitle';

const SECTIONS = [
  { title: 'Bien démarrer', items: FAQ },
  { title: 'Abonnement', items: PRICING_FAQ },
  { title: 'Commandes et livraisons', items: SPECIAL_CASES },
] as const;

/** Recherche sans tenir compte des accents ni des majuscules. */
const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/**
 * Centre d'aide (comme les autres SaaS) : les questions du site, avec une recherche, et un
 * accès direct au support WhatsApp. Les réponses sont les textes déjà validés du site public.
 */
export function HelpPage() {
  usePageTitle('Aide');
  const { me } = useSeller();
  const [query, setQuery] = useState('');
  const words = plain(query.trim());
  const sections = SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) => !words || plain(`${item.q} ${item.a}`).includes(words)),
  })).filter((section) => section.items.length > 0);
  const support = whatsappUrl(
    undefined,
    `Bonjour, je suis ${me.seller?.full_name ?? me.username}, j’ai une question.`,
  );

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Aide</h1>
      <input
        className={styles.search}
        type="search"
        aria-label="Rechercher dans l’aide"
        placeholder="Votre question (commission, livraison…)"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      {sections.length === 0 && (
        <p className={styles.muted}>Aucune réponse trouvée. Écrivez-nous sur WhatsApp.</p>
      )}
      {sections.map((section) => (
        <section key={section.title} className={styles.section}>
          <h2 className={styles.sectionTitle}>{section.title}</h2>
          <Faq items={section.items} />
        </section>
      ))}

      {support && (
        <Card className={styles.contact}>
          <h2 className={styles.sectionTitle}>Une autre question ?</h2>
          <p className={styles.muted}>Notre équipe vous répond sur WhatsApp.</p>
          <a
            className={styles.contactLink}
            href={support}
            target="_blank"
            rel="noopener noreferrer"
          >
            Écrire sur WhatsApp
          </a>
        </Card>
      )}
    </div>
  );
}
