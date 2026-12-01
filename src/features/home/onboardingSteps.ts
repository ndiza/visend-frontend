import type { useSeller } from '../seller/SellerContext';

export interface OnboardingStep {
  id: string;
  title: string;
  text: string;
  done: boolean;
}

/** Les 4 premières étapes du vendeur, d'après ses données (rien n'est déduit côté client). */
export function onboardingSteps(
  me: ReturnType<typeof useSeller>['me'],
  access: ReturnType<typeof useSeller>['access'],
  orderTotal: number | null,
): OnboardingStep[] {
  return [
    {
      id: 'email',
      title: 'Confirmez votre adresse e-mail',
      text: `Ouvrez le lien envoyé à ${me.email || 'votre adresse'}.`,
      done: me.seller?.email_verified !== false,
    },
    {
      id: 'payout',
      title: 'Ajoutez votre compte Wave ou Orange Money',
      text: 'Il faut l’ajouter avant votre premier versement de commissions.',
      done: me.seller?.payout_set !== false,
    },
    {
      id: 'plan',
      title: 'Choisissez votre abonnement',
      // DEC-144 : sans abonnement, aucun produit n'est visible.
      text: 'Votre niveau ouvre le catalogue et les commandes.',
      done: access.subscription_state !== 'none' && access.subscription_state !== 'trial',
    },
    {
      id: 'order',
      title: 'Passez votre première commande',
      text: 'Partagez un produit, appelez votre client, puis saisissez sa commande.',
      done: (orderTotal ?? 0) > 0,
    },
  ];
}
