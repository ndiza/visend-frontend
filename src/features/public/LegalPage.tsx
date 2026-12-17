import { LegalDocument } from './blocks';
import { MENTIONS, PRIVACY } from './legalContent';

/** Mentions légales et politique de confidentialité, textes validés par le fondateur. */
export function LegalPage({ kind }: { kind: 'mentions' | 'confidentialite' }) {
  return <LegalDocument doc={kind === 'confidentialite' ? PRIVACY : MENTIONS} />;
}
