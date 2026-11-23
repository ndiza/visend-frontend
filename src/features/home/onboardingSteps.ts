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
      text:
        access.reason === 'trial_used'
          ? 'Votre essai gratuit est terminé : choisissez un abonnement pour continuer vos ventes.'
          : access.subscription_state === 'trial'
            ? 'Après votre vente d’essai, un abonnement est nécessaire pour continuer.'
            : 'Votre niveau ouvre le catalogue et les commandes.',
      // DEC-119 : l'essai gratuit n'est pas un abonnement choisi.
      done: access.subscription_state !== 'none' && access.subscription_state !== 'trial',
    },
    {
      id: 'order',
      title: 'Passez votre première commande',
      text:
        access.subscription_state === 'trial'
          ? 'Elle est offerte avec l’essai gratuit, commission comprise.'
          : 'Partagez un produit, appelez votre client, puis saisissez sa commande.',
      done: (orderTotal ?? 0) > 0,
    },
  ];
}
