import { formatXof } from '../../shared/lib/money';
import type { JournalEntry } from './api';
import { paymentMethodLabel } from './subscriptionText';

/**
 * Relecture du 22/12 (B-5) : filet de sécurité côté écran, au cas où le serveur renverrait
 * encore le code brut d'une action (`label` égal à `action`, faute de traduction connue de
 * lui). Reprend les libellés de `visend-backend/apps/audit/selectors.py` (`ACTION_LABELS`) :
 * si le serveur ajoute une action, ce tableau doit être recopié à jour.
 */
const ACTION_LABELS: Record<string, string> = {
  'dispute.opened': 'Litige ouvert par le vendeur',
  'dispute.closed': 'Litige clos',
  'order.transition': 'Étape changée',
  'order.cancelled_by_admin': 'Commande annulée par Access Digital Groupe',
  'order.delivery_recorded': 'Livraison saisie',
  'order.cash_remitted': 'Espèces reçues',
  'order.mobile_payment_confirmed': 'Paiement confirmé',
  'order.refused_returned': 'Produits refusés revenus au dépôt',
  'order.customer_returned': 'Produits rendus après paiement (retour client)',
  'seller.approved': 'Vendeur validé',
  'seller.rejected': 'Demande refusée',
  'seller.suspended': 'Vendeur suspendu',
  'seller.reactivated': 'Vendeur réactivé',
  'seller.id_document.viewed': 'CNI consultée',
  'payout.approved': 'Versement validé',
  'payout.succeeded': 'Versement réussi',
  'payout.failed': 'Versement échoué',
  'settings.receiving_accounts.updated': 'Numéros de réception modifiés',
  'subscription.activated': 'Abonnement activé ou prolongé',
  'city.created': 'Ville ajoutée',
  'settings.catalog.updated': 'Seuil de stock bas modifié',
  'order.items_missing': 'Produit manquant signalé',
  'order.seller_choice': 'Choix du vendeur après un manquant',
  'product.units_missing': 'Exemplaires introuvables (commande)',
  'city.updated': 'Ville modifiée',
  'product.created': 'Produit créé',
  'product.updated': 'Produit modifié',
  'product.stock_adjusted': 'Stock corrigé',
  'product.media_added': 'Média ajouté',
  'product.media_removed': 'Média retiré',
  'product.media_moved': 'Ordre des médias modifié',
  'order.quick_settled': 'Commande livrée et payée',
  'staff.created': 'Employé ajouté',
  'staff.deactivated': 'Employé désactivé',
  'staff.reactivated': 'Employé réactivé',
  'appeal.submitted': 'Contestation de suspension envoyée',
  'appeal.answered': 'Réponse à la contestation',
  'appeal.auto_lifted': 'Suspension levée après la contestation',
  'appeal.notify_failed': 'Alerte de contestation non envoyée',
  'payout_account.set': 'Compte de versement enregistré',
  'payout_account.changed': 'Compte de versement modifié',
  'payout_account.locked': 'Changement de compte de versement verrouillé',
  'payout_account.alert_failed': 'Alerte de compte de versement non envoyée',
  'payout_account.password_failed': 'Mot de passe refusé (changement de compte de versement)',
  'payout_account.code_sent': 'Code de confirmation envoyé (compte de versement)',
  'payout_account.code_failed': 'Code de confirmation refusé (compte de versement)',
  'zone.updated': 'Tarif de zone modifié',
  'subscription.level_changed': 'Changement de niveau d’abonnement',
  'subscription.paid_online': 'Abonnement payé en ligne',
  'subscription.manual_review_alert_failed': 'Alerte de vérification manuelle non envoyée',
  'subscription.fee_rate_alert_failed': 'Alerte de taux de frais non envoyée',
  'subscription.moneyfusion_fee_rate_too_low': 'Taux de frais MoneyFusion trop bas',
  'subscription.upgrade_paid_too_late': 'Montée de niveau payée hors délai',
  'subscription.quote_stale_cancelled': 'Devis d’abonnement périmé annulé',
};

/** Libellé à afficher pour une ligne de journal : celui du serveur, sinon notre traduction. */
export function actionLabel(entry: JournalEntry): string {
  if (entry.label && entry.label !== entry.action) return entry.label;
  return ACTION_LABELS[entry.action] ?? entry.label;
}

const CHOICES: Record<string, string> = {
  send_rest: 'envoyer le reste',
  cancel: 'annuler toute la commande',
};

const OUTCOMES: Record<string, string> = {
  delivered: 'livrée',
  refused: 'refus total',
  unreachable: 'client absent ou injoignable',
  other: 'autre',
};

/** Détails utiles d'une ligne : montants, référence, quantités, motif (DEC-97). */
export function describeEntry(entry: JournalEntry): string[] {
  const a = entry.after;
  const out: string[] = [];
  const amount = (a.amount_xof ?? a.amount_collected_xof) as number | undefined;
  if (typeof amount === 'number') out.push(formatXof(amount));
  if (typeof a.reference === 'string' && a.reference) out.push(`réf. ${a.reference}`);
  if (typeof a.provider === 'string') out.push(paymentMethodLabel(a.provider));
  if (typeof a.outcome === 'string' && a.outcome) out.push(OUTCOMES[a.outcome] ?? a.outcome);
  for (const key of ['kept', 'returned', 'missing'] as const) {
    const map = a[key];
    if (map && typeof map === 'object') {
      const parts = Object.entries(map as Record<string, number>).map(
        ([name, n]) => `${name} × ${n}`,
      );
      const label = { kept: 'gardés', returned: 'revenus', missing: 'manquants' }[key];
      if (parts.length) out.push(`${label} : ${parts.join(', ')}`);
    }
  }
  if (typeof a.choice === 'string') out.push(`choix : ${CHOICES[a.choice] ?? a.choice}`);
  if (entry.action === 'product.units_missing' && typeof a.quantity === 'number')
    out.push(`${a.quantity} introuvable(s), commande de ${String(a.order_customer)}`);
  const fee = a.transport_fee_xof;
  if (typeof fee === 'number') {
    const was = entry.before.transport_fee_xof;
    out.push(
      typeof was === 'number'
        ? `tarif ${formatXof(was)} → ${formatXof(fee)}`
        : `tarif ${formatXof(fee)}`,
    );
  }
  if (typeof a.note === 'string' && a.note) out.push(`motif : ${a.note}`);
  if (typeof a.level === 'number' && typeof a.months === 'number')
    out.push(`niveau ${a.level}, ${a.months} mois`);
  if (typeof a.delta === 'number')
    out.push(`${a.delta > 0 ? '+' : ''}${a.delta} (stock : ${String(a.stock)})`);
  if (typeof a.wave === 'string')
    out.push(`Wave ${a.wave || '—'}, Orange Money ${String(a.orange_money) || '—'}`);
  return out;
}
