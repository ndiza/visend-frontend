/** Données de l'espace vendeur. Toutes les règles sont calculées par l'API. */
import { apiFetch } from '../../shared/api/client';

export interface Access {
  level: number | null;
  /** DEC-136 : commissions visibles sous ce montant ; null = sans limite. */
  commission_below_xof: number | null;
  /** DEC-137 : essai gratuit, seuls les produits cochés par l'admin. */
  trial_only: boolean;
  subscription_state: 'none' | 'trial' | 'active' | 'grace' | 'expired';
  ends_at: string | null;
  grace_until: string | null;
  can_order: boolean;
  reason: string;
  renewal_reminder: 'soon' | 'today' | null;
  can_upgrade: boolean;
  /** DEC-124/DEC-154 : paiement en ligne disponible (SasPay ; sinon, demande par WhatsApp). */
  online_payment?: boolean;
  /** DEC-157 : message de bienvenue du premier abonnement, pas encore fermé. */
  show_welcome?: boolean;
}

export interface OrderCount {
  status: string;
  label: string;
  count: number;
}

export interface CommissionSummary {
  due_xof: number;
  paid_xof: number;
  next_due_at: string | null;
  outstanding_charges_xof: number;
}

export const fetchAccess = () => apiFetch<Access>('/seller/access');
export const fetchOrderCounts = () => apiFetch<OrderCount[]>('/seller/orders/summary');
export const fetchCommissionSummary = () =>
  apiFetch<CommissionSummary>('/seller/commissions/summary');

export interface SellerIndicators {
  orders_this_month: number;
  orders_attempted: number;
  orders_delivered: number;
  delivery_success_percent: number | null;
  last_30_days_attempted: number;
  last_30_days_delivered: number;
  last_30_days_success_percent: number | null;
  subscription_days_left: number | null;
  /** Commandes du mois hors annulées : ventes et commission estimée (calculées par le serveur). */
  sales_this_month_xof: number;
  commission_this_month_xof: number;
  /** Évolution par rapport au mois précédent, en % ; null sans base de comparaison. */
  orders_trend_percent: number | null;
  sales_trend_percent: number | null;
  commission_trend_percent: number | null;
}

export const fetchSellerIndicators = () => apiFetch<SellerIndicators>('/seller/indicators');

export type TimelineScale = 'day' | 'week' | 'month' | 'year';

export interface CommissionTimeline {
  scale: TimelineScale;
  points: { start: string; amount_xof: number; orders: number }[];
}

/** Commissions gagnées par période, pour le graphique de l'accueil. */
export const fetchCommissionTimeline = (scale: TimelineScale) =>
  apiFetch<CommissionTimeline>(`/seller/commissions/timeline?scale=${scale}`);

/** Historique de facturation du vendeur connecté (page « Mon abonnement »). */
export interface SubscriptionRow {
  level: number;
  price_xof: number;
  starts_at: string | null;
  ends_at: string | null;
  status: 'pending' | 'active' | 'expired' | 'cancelled' | 'replaced';
  /** DEC-165-1 : date du remplacement par un changement de niveau, si `status === 'replaced'`. */
  replaced_at?: string | null;
  payments: {
    receipt_number: string | null;
    amount_xof: number;
    /** DEC-178 : frais de paiement ajoutés (MoneyFusion uniquement) ; 0 sinon. */
    fee_xof?: number;
    /** DEC-178 : montant payé + frais ; égal à `amount_xof` sans frais. */
    total_xof?: number;
    provider: string;
    paid_at: string | null;
  }[];
}

export const fetchSubscriptionHistory = () => apiFetch<SubscriptionRow[]>('/seller/subscriptions');

/** Cloche : derniers événements du vendeur (commandes, versements, abonnement). */
export interface SellerNotification {
  id: number;
  kind: 'order' | 'payout' | 'subscription';
  title: string;
  link: string;
  amount_xof: number | null;
  created_at: string;
}

export const fetchNotifications = () => apiFetch<SellerNotification[]>('/seller/notifications');

/** DEC-124/DEC-154 : démarre le paiement en ligne au niveau choisi (lien du prestataire). */
/** DEC-168 : prix de chaque niveau pour ce vendeur, maintenant (calculé par le serveur). */
export interface LevelOption {
  level: number;
  kind: 'new' | 'renew' | 'upgrade' | 'downgrade';
  monthly_price_xof: number;
  /** DEC-168 : pour `kind: "upgrade"`, seulement la différence au prorata du temps restant
   * (toujours strictement sous `monthly_price_xof`) ; prix plein sinon. */
  amount_due_xof: number;
  /** null seulement pour `kind: "new"` (jamais abonné ou coupé) ; sinon une date réelle
   * (« maintenant » pour une montée, fin de la période payée la plus lointaine pour un
   * renouvellement ou une descente). */
  starts_at: string | null;
  /** Échéance : même que l'ancien niveau pour une montée (avance comprise) ; un mois après
   * `starts_at` pour un renouvellement ou une descente ; même règle que `starts_at` pour `null`. */
  ends_at: string | null;
  current_level?: number | null;
  /** Conservés pour compatibilité (toujours `true` / `null`). */
  allowed?: boolean;
  available_from?: string | null;
  /** DEC-178 : frais ajoutés au moment de payer en ligne (0 si aucun, calculé par le serveur). */
  payment_fee_xof: number;
  /** DEC-178 : `amount_due_xof` + `payment_fee_xof` ; c'est ce total qui est demandé au paiement. */
  total_to_pay_xof: number;
}

export const fetchLevelOptions = () => apiFetch<LevelOption[]>('/seller/subscriptions/options');

/** DEC-133 : au retour du paiement, relit chez le prestataire les paiements en attente. */
/** DEC-157 : le vendeur ferme le message de bienvenue. */
export const markWelcomeSeen = () => apiFetch<void>('/seller/welcome/seen', { method: 'POST' });

export const syncPayments = () => apiFetch<void>('/seller/subscriptions/sync', { method: 'POST' });

export const startCheckout = (level: number) =>
  apiFetch<{ checkout_url: string }>('/seller/subscriptions/checkout', {
    method: 'POST',
    body: JSON.stringify({ level }),
  });

/** DEC-141 : lien de formation de son niveau ou d'un niveau inférieur (abonnement en cours). */
export interface TrainingLink {
  id: number;
  level: number;
  title: string;
  url: string;
}

export const fetchTrainingLinks = () => apiFetch<TrainingLink[]>('/seller/training-links');

/** « Communiqués ADG » en ligne, du plus récent au plus ancien. */
export interface Announcement {
  id: number;
  title: string;
  body: string;
  created_at: string;
}

export const fetchAnnouncements = () => apiFetch<Announcement[]>('/seller/announcements');

/** DEC-163 : contestation d'une suspension. */
export interface SuspensionAppeal {
  id: string;
  text: string;
  created_at: string;
  respond_by: string;
  status: 'pending' | 'lifted' | 'upheld';
  response: string;
  responded_at: string | null;
  overdue: boolean;
}

export interface SuspensionAppealState {
  suspended: boolean;
  reason: string;
  suspended_at: string | null;
  can_appeal: boolean;
  current: SuspensionAppeal | null;
}

export const fetchSuspensionAppeal = () =>
  apiFetch<SuspensionAppealState>('/seller/suspension-appeal');

export const submitSuspensionAppeal = (text: string) =>
  apiFetch<SuspensionAppeal>('/seller/suspension-appeal', {
    method: 'POST',
    body: JSON.stringify({ text }),
  });
