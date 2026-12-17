import { LegalDocument } from '../../public/blocks';
import { TERMS } from '../../public/legalContent';

/** Conditions générales d'utilisation et de vente, texte validé par le fondateur. */
export function TermsPage() {
  return <LegalDocument doc={TERMS} />;
}
