/** Espace admin. Montants, étapes possibles et contrôles viennent tous de l'API. */
import { apiFetch } from '../../shared/api/client';
import type { SellerStatus } from '../auth/api';
import type { SellerOrderDetail } from '../orders/api';

export interface Page<T> {
  count: number;
  next: string | null;
  results: T[];
}

const qs = (params: Record<string, string | number | undefined>) => {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') q.set(k, String(v));
  const s = q.toString();
  return s ? `?${s}` : '';
};

// --- Journal (DEC-97)

export interface JournalEntry {
  action: string;
  label: string;
  actor: string;
  at: string;
  before: Record<string, unknown>;
  after: Record<string, unknown>;
}

// --- Vendeurs (A2)

export interface AdminSeller {
  id: string;
  full_name: string;
  phone: string;
  legal_status: 'individual' | 'company';
  status: SellerStatus;
  review_note: string;
  phone_verified: boolean;
  documents_submitted: boolean;
  /** DEC-116 : e-mail de connexion, sa confirmation, compte de versement renseigné. */
  email: string;
  email_verified: boolean;
  payout_set: boolean;
  created_at: string;
}

export interface AdminSellerDetail extends AdminSeller {
  ninea: string;
  payout: {
    wallet: string;
    phone: string;
    account_name: string;
    /** DEC-158 : date du dernier changement, et fin du blocage de 72 h si en cours. */
    changed_at: string | null;
    hold_until: string | null;
  };
  subscription: { level: number | null; state: string; ends_at: string | null };
  refusals: Record<string, number | null>;
  /** DEC-163 (A-10) : réservé à l'admin (absent pour l'employé). */
  appeal?: AdminSellerAppeal | null;
}

/** DEC-163 : dernière contestation de suspension de ce vendeur, vue par l'admin. */
export interface AdminSellerAppeal {
  id: string;
  text: string;
  created_at: string;
  respond_by: string;
  status: 'pending' | 'lifted' | 'upheld';
  response: string;
  responded_at: string | null;
  overdue: boolean;
}

export const fetchSellers = (params: { status?: string; search?: string; page?: number }) =>
  apiFetch<Page<AdminSeller>>(`/admin/sellers${qs(params)}`);
export const fetchSeller = (id: string) => apiFetch<AdminSellerDetail>(`/admin/sellers/${id}`);
export const fetchSellerJournal = (id: string) =>
  apiFetch<JournalEntry[]>(`/admin/sellers/${id}/journal`);
export const idDocumentUrl = (id: string) => `/api/v1/admin/sellers/${id}/id-document`;

export function sellerAction(
  id: string,
  action: 'approve' | 'reject' | 'suspend' | 'reactivate',
  reason?: string,
) {
  return apiFetch<AdminSellerDetail>(`/admin/sellers/${id}/${action}`, {
    method: 'POST',
    ...(reason !== undefined ? { body: JSON.stringify({ reason }) } : {}),
  });
}

/** DEC-163 : réponse de l'admin à une contestation (réservé à l'admin, jamais l'employé). */
export const answerAppeal = (id: string, decision: 'lifted' | 'upheld', response: string) =>
  apiFetch<AdminSellerDetail>(`/admin/sellers/${id}/appeal-response`, {
    method: 'POST',
    body: JSON.stringify({ decision, response }),
  });

// --- Commandes (A3, A4, A5)

export interface AdminOrder extends SellerOrderDetail {
  seller: { id: string; full_name: string };
  carrier: { kind: string; name: string };
  refused_return_pending: boolean;
  refused_returned_at: string | null;
  cash: {
    amount_xof: number;
    collected_at: string;
    remitted_at: string | null;
    overdue: boolean;
  } | null;
  payments: {
    amount_xof: number;
    provider: string;
    reference: string;
    confirmed_at: string | null;
  }[];
  next_steps: string[];
  can_mark_missing: boolean;
}

export interface OrderFilters {
  status?: string;
  zone?: 'dakar' | 'outside' | '';
  search?: string;
  carrier?: string;
  refused_return_pending?: 'true';
  page?: number;
}

export const fetchAdminOrders = (filters: OrderFilters) =>
  apiFetch<Page<AdminOrder>>(`/admin/orders${qs({ ...filters })}`);
export const fetchAdminOrder = (id: string) => apiFetch<AdminOrder>(`/admin/orders/${id}`);
export const fetchOrderJournal = (id: string) =>
  apiFetch<JournalEntry[]>(`/admin/orders/${id}/journal`);

const post = <T>(path: string, body?: unknown) =>
  apiFetch<T>(path, {
    method: 'POST',
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

export const moveOrder = (
  id: string,
  toStatus: string,
  carrier?: { carrier_kind: string; carrier_name: string },
) => post<AdminOrder>(`/admin/orders/${id}/transitions`, { to_status: toStatus, ...carrier });

/** DEC-183 : plusieurs commandes à l'étape suivante (transporteur obligatoire pour l'expédition). */
export interface BulkResult {
  id: string;
  ok: boolean;
  code?: string;
  status?: string;
}

export const bulkNextStep = (
  orderIds: string[],
  carrier?: { carrier_kind: string; carrier_name: string },
) =>
  post<{ results: BulkResult[] }>('/admin/orders/bulk-next-step', {
    order_ids: orderIds,
    ...carrier,
  });

/** DEC-183 : « Livrée et payée » (livraison complète, montant prévu reçu). */
export const quickSettle = (
  id: string,
  payment?: { wallet: 'wave' | 'orange_money'; provider_reference: string },
) => post<AdminOrder>(`/admin/orders/${id}/quick-settle`, payment ?? {});

export type Kept = { product_id: string; quantity: number }[];

export interface DeliveryQuote {
  products_xof: number;
  transport_xof: number;
  to_collect_xof: number;
  commission_xof: number;
  nothing_kept: boolean;
}

export const quoteDelivery = (id: string, kept: Kept) =>
  post<DeliveryQuote>(`/admin/orders/${id}/delivery-quote`, { kept });

export const recordDelivery = (
  id: string,
  body: {
    outcome: 'delivered' | 'refused' | 'unreachable';
    kept?: Kept;
    amount_collected_xof?: number;
  },
) => post<AdminOrder>(`/admin/orders/${id}/delivery`, body);

export const confirmCash = (id: string) => post<AdminOrder>(`/admin/orders/${id}/cash-remittance`);

export const confirmMobilePayment = (
  id: string,
  body: { wallet: 'wave' | 'orange_money'; provider_reference: string; amount_xof: number },
) => post<AdminOrder>(`/admin/orders/${id}/mobile-payment`, body);

export const confirmRefusedReturn = (id: string) =>
  post<AdminOrder>(`/admin/orders/${id}/refused-return`);

/** DEC-126 : produits rendus par le client après paiement, revenus au dépôt. */
export const recordCustomerReturn = (
  id: string,
  items: { product_id: string; quantity: number }[],
) => post<AdminOrder>(`/admin/orders/${id}/customer-return`, { items });

// --- Accueil (A1) et réglages (DEC-96)

export interface WorkQueues {
  sellers_to_review: number;
  orders_to_confirm: number;
  orders_to_prepare: number;
  orders_to_ship: number;
  orders_shipping: number;
  cash_to_confirm: number;
  cash_overdue: number;
  payments_pending: number;
  refused_returns_pending: number;
  commissions_due: number;
  commissions_due_xof: number;
  awaiting_seller_overdue: number;
  /** DEC-122 : litiges des vendeurs encore ouverts. */
  disputes_open: number;
  /** DEC-163 (A-10) : présent seulement pour l'admin, absent pour l'employé. */
  pending_appeals?: PendingAppeal[];
}

/** DEC-163 : contestation d'une suspension en attente de réponse. */
export interface PendingAppeal {
  seller_id: string;
  full_name: string;
  created_at: string;
  respond_by: string;
  overdue: boolean;
}

/** Indicateurs de l'accueil admin. */
export interface AdminIndicators {
  today_by_status: { status: string; label: string; count: number }[];
  awaiting_seller: {
    id: string;
    code: string;
    customer_name: string;
    seller: string;
    seller_id: string;
    since: string;
  }[];
  low_stock_threshold: number;
  /** Produits du catalogue (hors archivés), dont publiés. */
  products_total: number;
  products_published: number;
  low_stock: { id: string; name: string; stock_available: number }[];
  month: {
    sales_xof: number;
    subscriptions_xof: number;
    transport_xof: number;
    margin_xof: number | null;
    return_costs_xof: number;
    deductions_recovered_xof: number;
    missing_purchase_price: string[];
  };
  refusal_rates: {
    seller_id: string;
    full_name: string;
    orders_attempted: number;
    orders_refused: number;
    refusal_rate_percent: number;
  }[];
  subscriptions_expiring: {
    seller_id: string;
    full_name: string;
    level: number;
    ends_at: string;
  }[];
  /** Vendeurs par abonnement : essai, niveau en cours, expiré, aucun. */
  seller_mix: { key: string; label: string; count: number }[];
}

export const fetchAdminIndicators = () => apiFetch<AdminIndicators>('/admin/indicators');

export const fetchWorkQueues = () => apiFetch<WorkQueues>('/admin/dashboard');

export interface ReceivingAccounts {
  wave_number: string;
  orange_money_number: string;
  updated_at?: string;
}

export const fetchReceivingAccounts = () =>
  apiFetch<ReceivingAccounts>('/admin/settings/receiving-accounts');
export const saveReceivingAccounts = (body: ReceivingAccounts) =>
  apiFetch<ReceivingAccounts>('/admin/settings/receiving-accounts', {
    method: 'PUT',
    body: JSON.stringify(body),
  });

/** Vidéo de présentation publique (28/12/2026) : lien YouTube collé par l'admin. */
export interface TutorialVideoSetting {
  video_id: string | null;
}
export const fetchTutorialVideoSetting = () =>
  apiFetch<TutorialVideoSetting>('/admin/settings/tutorial-video');
export const saveTutorialVideoSetting = (url: string) =>
  apiFetch<TutorialVideoSetting>('/admin/settings/tutorial-video', {
    method: 'PUT',
    body: JSON.stringify({ url }),
  });

// --- Produits et stock (SC-32, SC-33)

export interface AdminProduct {
  id: string;
  name: string;
  description: string;
  price_xof: number;
  commission_xof: number;
  purchase_price_xof: number | null;
  /** DEC-137 : visible et vendable pendant l'essai gratuit. */
  visible_in_trial: boolean;
  /** Identifiant de la catégorie, null = « Autres ». */
  category: string | null;
  stock_available: number;
  status: 'draft' | 'published' | 'archived';
  created_at: string;
  updated_at: string;
  media: {
    id: string;
    kind: 'image' | 'video';
    url: string;
    /** Vignette légère (image seulement), pour les listes. Absente sur les serveurs plus anciens. */
    thumbnail_url?: string | null;
    size_bytes: number | null;
    sort_order: number;
  }[];
  visible_from_level: number | null;
}

export interface StockMovementRow {
  delta: number;
  reason: string;
  reason_label: string;
  note: string;
  author: string;
  order_id: string | null;
  created_at: string;
}

export type ProductInput = Pick<
  AdminProduct,
  | 'name'
  | 'description'
  | 'price_xof'
  | 'commission_xof'
  | 'purchase_price_xof'
  | 'visible_in_trial'
  | 'status'
> & { category?: string | null };

export const fetchAdminProducts = (params: {
  search?: string;
  status?: string;
  /** Identifiant de catégorie, ou « none » pour « Autres ». */
  category?: string;
}) => apiFetch<Page<AdminProduct>>(`/admin/products${qs({ ...params, page_size: 100 })}`);
export const fetchAdminProduct = (id: string) => apiFetch<AdminProduct>(`/admin/products/${id}`);
export const createProduct = (body: ProductInput) => post<AdminProduct>('/admin/products', body);
export const updateProduct = (id: string, body: Partial<ProductInput>) =>
  apiFetch<AdminProduct>(`/admin/products/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
export const adjustStock = (
  id: string,
  body: { kind: 'entry' | 'correction'; delta: number; reason: string },
) => post<AdminProduct>(`/admin/products/${id}/stock`, body);
export const fetchStockMovements = (id: string) =>
  apiFetch<StockMovementRow[]>(`/admin/products/${id}/stock-movements`);
export const fetchProductJournal = (id: string) =>
  apiFetch<JournalEntry[]>(`/admin/products/${id}/journal`);

export function uploadMedia(id: string, kind: 'image' | 'video', file: File) {
  const form = new FormData();
  form.append('kind', kind);
  form.append('file', file);
  return apiFetch<AdminProduct>(`/admin/products/${id}/media`, { method: 'POST', body: form });
}

export const removeMedia = (url: string) =>
  apiFetch<AdminProduct>(url.replace('/api/v1', ''), { method: 'DELETE' });

/** Déplace une photo ou vidéo : position 0 = photo principale (catalogue). */
export const moveMedia = (url: string, position: number) =>
  apiFetch<AdminProduct>(url.replace('/api/v1', ''), {
    method: 'PATCH',
    body: JSON.stringify({ position }),
  });

// --- Abonnements (SC-39, DEC-71)

export interface Plan {
  level: number;
  price_xof: number;
}

export interface SellerSubscriptions {
  current: {
    level: number | null;
    state: string;
    ends_at: string | null;
    grace_until: string | null;
  };
  history: {
    level: number;
    price_xof: number;
    starts_at: string | null;
    ends_at: string | null;
    status: string;
    /** DEC-165-1 : date du remplacement par un changement de niveau, si `status === 'replaced'`. */
    replaced_at?: string | null;
    created_at: string;
    payments: { amount_xof: number; provider: string; reference: string; paid_at: string | null }[];
  }[];
  /** DEC-168 : prix de chaque niveau pour ce vendeur, maintenant (calculé par le serveur). */
  options?: {
    level: number;
    kind: 'new' | 'renew' | 'upgrade' | 'downgrade';
    monthly_price_xof: number;
    /** Pour `kind: "upgrade"`, seulement la différence au prorata du temps restant. */
    amount_due_xof: number;
    starts_at: string | null;
    ends_at: string | null;
  }[];
}

export interface ActivationInput {
  level: number;
  months: number;
  /** DEC-168 : « upgrade » pour une montée immédiate au prorata, « after_current » pour un
   * renouvellement ou une descente enchaînés, « now » pour un premier abonnement ou une
   * reprise après coupure. */
  start: 'now' | 'after_current' | 'upgrade';
  method: 'wave' | 'orange_money' | 'cash';
  reference: string;
}

export const fetchPlans = () => apiFetch<Plan[]>('/admin/plans');
export const fetchSellerSubscriptions = (id: string) =>
  apiFetch<SellerSubscriptions>(`/admin/sellers/${id}/subscriptions`);
export const activateSubscription = (id: string, body: ActivationInput) =>
  post<SellerSubscriptions>(`/admin/sellers/${id}/subscriptions`, body);

// --- Villes (SC-40) et journal global (SC-41)

/** Lieu de livraison : quartier de Dakar (zone 1 à 5) ou ville hors de Dakar (zone 0). */
export interface City {
  id: number;
  name: string;
  zone: number;
  is_dakar: boolean;
  /** Tarif de la zone, payé par le client (DEC-134, DEC-135). */
  transport_fee_xof: number;
  is_active: boolean;
  updated_at: string;
}

type CityInput = { name: string; zone: number; is_active: boolean };

export const fetchCities = () => apiFetch<Page<City>>('/admin/cities?page_size=100');
export const createCity = (body: CityInput) => post<City>('/admin/cities', body);
export const updateCity = (id: number, body: Partial<CityInput>) =>
  apiFetch<City>(`/admin/cities/${id}`, { method: 'PATCH', body: JSON.stringify(body) });

export interface DeliveryZone {
  number: number;
  label: string;
  is_dakar: boolean;
  fee_xof: number;
  updated_at: string;
}

export const fetchZones = () => apiFetch<DeliveryZone[]>('/admin/delivery-zones');
export const updateZone = (number: number, fee_xof: number) =>
  apiFetch<DeliveryZone>(`/admin/delivery-zones/${number}`, {
    method: 'PATCH',
    body: JSON.stringify({ fee_xof }),
  });

export interface GlobalJournalEntry extends JournalEntry {
  object: string;
  link: string;
}

export const fetchGlobalJournal = (params: { category?: string; actor?: string; page?: number }) =>
  apiFetch<Page<GlobalJournalEntry>>(`/admin/journal${qs(params)}`);

/** Produit manquant avant l'expédition : la commande attend le choix du vendeur. */
export const markMissing = (id: string, missing: Kept) =>
  post<AdminOrder>(`/admin/orders/${id}/missing-items`, { missing });

export const fetchCatalogSettings = () =>
  apiFetch<{ low_stock_threshold: number }>('/admin/settings/catalog');
export const saveCatalogSettings = (low_stock_threshold: number) =>
  apiFetch<{ low_stock_threshold: number }>('/admin/settings/catalog', {
    method: 'PUT',
    body: JSON.stringify({ low_stock_threshold }),
  });

export type SubscriptionState = 'none' | 'active' | 'grace' | 'expired';

export interface SubscriptionRow {
  seller_id: string;
  full_name: string;
  phone: string;
  seller_status: SellerStatus;
  level: number | null;
  state: SubscriptionState;
  ends_at: string | null;
  grace_until: string | null;
  paid_until: string | null;
  last_payment: {
    amount_xof: number;
    provider: string;
    reference: string;
    paid_at: string | null;
  } | null;
}

export const fetchSubscriptions = (state = '') =>
  apiFetch<SubscriptionRow[]>(`/admin/subscriptions${qs({ state })}`);

/** Catégories du catalogue (DEC-114), gérées par l'admin. */
export interface AdminCategory {
  id: string;
  name: string;
  position: number;
  product_count: number;
}

export const fetchCategories = () => apiFetch<AdminCategory[]>('/admin/categories');
export const createCategory = (body: { name: string; position?: number }) =>
  post<AdminCategory>('/admin/categories', body);
export const updateCategory = (id: string, body: { name?: string; position?: number }) =>
  apiFetch<AdminCategory>(`/admin/categories/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
export const deleteCategory = (id: string) =>
  apiFetch<null>(`/admin/categories/${id}`, { method: 'DELETE' });

/** Accueil admin : commandes et ventes de produits payées par période. */
export interface AdminTimeline {
  scale: 'day' | 'week' | 'month' | 'year';
  points: { start: string; orders: number; paid_orders: number; sales_xof: number }[];
}
export const fetchAdminTimeline = (scale: AdminTimeline['scale']) =>
  apiFetch<AdminTimeline>(`/admin/stats/timeline?scale=${scale}`);

/** Accueil admin : produits les plus vendus et meilleurs vendeurs du mois. */
export interface AdminTop {
  products: { id: string; name: string; units: number; sales_xof: number }[];
  sellers: {
    id: string;
    name: string;
    orders: number;
    sales_xof: number;
    commissions_xof: number;
  }[];
  /** Ventes de produits payées du mois par catégorie (« Autres » sans catégorie). */
  categories: { name: string; sales_xof: number }[];
}
export const fetchAdminTop = () => apiFetch<AdminTop>('/admin/stats/top');

// --- Litiges (DEC-122)

export interface AdminDispute {
  id: string;
  order_id: string;
  order_code: string;
  reason_label: string;
  message: string;
  status: 'open' | 'resolved' | 'rejected';
  status_label: string;
  admin_response: string;
  created_at: string;
  closed_at: string | null;
  seller_id: string;
  seller_name: string;
}

export const fetchDisputes = (status: string) =>
  apiFetch<AdminDispute[]>(`/admin/disputes${status ? `?status=${status}` : ''}`);

export const closeDispute = (id: string, status: 'resolved' | 'rejected', response: string) =>
  apiFetch<AdminDispute>(`/admin/disputes/${id}/close`, {
    method: 'POST',
    body: JSON.stringify({ status, response }),
  });

/** DEC-141 : lien de formation ou de ressource rattaché à un niveau. */
export interface AdminTrainingLink {
  id: number;
  level: number;
  title: string;
  url: string;
  position: number;
  is_active: boolean;
  updated_at: string;
}

type TrainingInput = Pick<AdminTrainingLink, 'level' | 'title' | 'url'> &
  Partial<Pick<AdminTrainingLink, 'is_active' | 'position'>>;

export const fetchTrainingLinksAdmin = () => apiFetch<AdminTrainingLink[]>('/admin/training-links');
export const createTrainingLink = (body: TrainingInput) =>
  post<AdminTrainingLink>('/admin/training-links', body);
export const updateTrainingLink = (id: number, body: Partial<TrainingInput>) =>
  apiFetch<AdminTrainingLink>(`/admin/training-links/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
export const deleteTrainingLink = (id: number) =>
  apiFetch<null>(`/admin/training-links/${id}`, { method: 'DELETE' });

/** Vue « Stock par catégorie » : produits publiés, stock et niveau de chaque produit. */
export interface CatalogOverviewRow {
  category: { id: string; name: string } | null;
  published_count: number;
  total_count: number;
  stock_total: number;
  products: {
    id: string;
    name: string;
    status: 'draft' | 'published' | 'archived';
    stock_available: number;
    low_stock: boolean;
    visible_from_level: number | null;
    /** Photo principale (route protégée admin), ou null. */
    image_url: string | null;
    /** Vignette légère de la photo principale, pour cette liste. Absente sur les serveurs plus anciens. */
    thumbnail_url?: string | null;
  }[];
}

export const fetchCatalogOverview = () => apiFetch<CatalogOverviewRow[]>('/admin/catalog/overview');

/** « Communiqués ADG » : message court écrit par l'admin, lu par tous les vendeurs. */
export interface AdminAnnouncement {
  id: number;
  title: string;
  body: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

type AnnouncementInput = Pick<AdminAnnouncement, 'title' | 'body'> &
  Partial<Pick<AdminAnnouncement, 'is_active'>>;

export const fetchAnnouncementsAdmin = () => apiFetch<AdminAnnouncement[]>('/admin/announcements');
export const createAnnouncement = (body: AnnouncementInput) =>
  post<AdminAnnouncement>('/admin/announcements', body);
export const updateAnnouncement = (id: number, body: Partial<AnnouncementInput>) =>
  apiFetch<AdminAnnouncement>(`/admin/announcements/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
export const deleteAnnouncement = (id: number) =>
  apiFetch<null>(`/admin/announcements/${id}`, { method: 'DELETE' });

/** Employés (DEC-156) : ajoutés par l'admin, ils se connectent sans s'inscrire. */
export interface StaffMember {
  id: string;
  full_name: string;
  email: string;
  is_active: boolean;
  /** Mot de passe pas encore choisi : le lien reçu par e-mail n'a pas servi. */
  invitation_pending: boolean;
  date_joined: string;
  last_login: string | null;
}

export const fetchStaff = () => apiFetch<StaffMember[]>('/admin/staff');
export const createStaff = (body: { full_name: string; email: string }) =>
  post<StaffMember & { email_sent: boolean }>('/admin/staff', body);
export const setStaffActive = (id: string, isActive: boolean) =>
  post<StaffMember>(`/admin/staff/${id}/active`, { is_active: isActive });
export const resendStaffInvitation = (id: string) =>
  post<{ email_sent: boolean }>(`/admin/staff/${id}/invitation`, {});
