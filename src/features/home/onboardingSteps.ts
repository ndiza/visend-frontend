import type { useSeller } from '../seller/SellerContext';

export interface OnboardingStep {
  id: string;
  title: string;
  text: string;
  done: boolean;
}

/**
 * Les 3 premières étapes du vendeur, d'après ses données (rien n'est déduit côté client).
 * DEC-175 : l'adresse e-mail est confirmée avant la connexion, donc plus d'étape ici.
 */
export function onboardingSteps(
  me: ReturnType<typeof useSeller>['me'],
  access: ReturnType<typeof useSeller>['access'],
  orderTotal: number | null,
): OnboardingStep[] {
  return [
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
