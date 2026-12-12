/**
 * Renouveler ou monter de niveau par WhatsApp, en attendant le paiement en ligne (DEC-94).
 * Le message prérempli donne au support le nom, le numéro et le niveau souhaité du vendeur.
 */
import { whatsappUrl } from '../../shared/lib/support';
import type { Me } from '../auth/api';
import { formatLocal, withoutPrefix } from '../auth/phone';

function who(me: Me): string {
  const name = me.seller?.full_name ?? me.username;
  const phone = me.seller ? formatLocal(withoutPrefix(me.seller.phone)) : '';
  return phone ? `${name} (${phone})` : name;
}

export function renewUrl(me: Me, level: number | null): string | null {
  const target = level !== null ? ` au Niveau ${level}` : '';
  return whatsappUrl(
    undefined,
    `Bonjour, je suis ${who(me)}, je souhaite renouveler mon abonnement Access Digital Groupe${target}.`,
  );
}

/** Le niveau suivant n'est proposé que si l'API indique qu'il existe (can_upgrade). */
export function upgradeUrl(me: Me, level: number | null): string | null {
  const target = level !== null ? ` au Niveau ${level + 1}` : ' au niveau supérieur';
  return whatsappUrl(
    undefined,
    `Bonjour, je suis ${who(me)}, je souhaite passer${target} sur Access Digital Groupe.`,
  );
}

/** Pas encore d'abonnement : le vendeur demande à en choisir un. */
export function subscribeUrl(me: Me): string | null {
  return whatsappUrl(
    undefined,
    `Bonjour, je suis ${who(me)}, je souhaite choisir un abonnement Access Digital Groupe.`,
  );
}

/** Page Abonnement : le vendeur demande un niveau précis (premier abonnement ou niveau supérieur). */
export function chooseLevelUrl(
  me: Me,
  level: number,
  hasSubscription: boolean,
  /** DEC-168 : montant calculé par la plateforme (prorata pour une montée, prix plein sinon). */
  amountText = '',
): string | null {
  const verb = hasSubscription ? 'passer au' : 'choisir le';
  return whatsappUrl(
    undefined,
    `Bonjour, je suis ${who(me)}, je souhaite ${verb} Niveau ${level} sur Access Digital Groupe${amountText}.`,
  );
}
