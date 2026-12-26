import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router';

import {
  ConfirmEmailPage,
  ForgotPasswordPage,
  ResetPasswordPage,
} from '../features/auth/pages/EmailLinkPages';
import { LoginPage } from '../features/auth/pages/LoginPage';
import { SignupPage } from '../features/auth/pages/SignupPage';
import { TermsPage } from '../features/auth/pages/TermsPage';
import { Spinner } from '../shared/ui';
import { Toaster } from '../shared/ui/Toaster';
import { NotFoundPage } from '../features/public/NotFoundPage';
import { PublicHomePage } from '../features/public/PublicHomePage';
import { PublicLayout } from '../features/public/PublicLayout';

/*
 * Chargement à la demande (performance) : l'accueil public (ci-dessus) charge le moins de
 * code possible. Les pages publiques secondaires, l'espace vendeur et l'espace admin sont
 * découpés en fichiers séparés, téléchargés seulement quand le vendeur ou l'admin y accède.
 * `Spinner` (cercle de marque) sert de repli pendant le téléchargement. L'authentification
 * (inscription, connexion…) reste chargée avec l'accueil : un vendeur sans session y atterrit
 * presque toujours en premier, autant éviter un aller-retour réseau supplémentaire.
 */
const HowItWorksPage = lazy(() =>
  import('../features/public/HowItWorksPage').then((m) => ({ default: m.HowItWorksPage })),
);
const PricingPage = lazy(() =>
  import('../features/public/PricingPage').then((m) => ({ default: m.PricingPage })),
);
const AboutPage = lazy(() =>
  import('../features/public/AboutPage').then((m) => ({ default: m.AboutPage })),
);
const ContactPage = lazy(() =>
  import('../features/public/ContactPage').then((m) => ({ default: m.ContactPage })),
);
const LegalPage = lazy(() =>
  import('../features/public/LegalPage').then((m) => ({ default: m.LegalPage })),
);

const SellerLayout = lazy(() =>
  import('../layouts/SellerLayout').then((m) => ({ default: m.SellerLayout })),
);
const HomePage = lazy(() =>
  import('../features/home/HomePage').then((m) => ({ default: m.HomePage })),
);
const CatalogPage = lazy(() =>
  import('../features/catalog/CatalogPage').then((m) => ({ default: m.CatalogPage })),
);
const ProductPage = lazy(() =>
  import('../features/catalog/ProductPage').then((m) => ({ default: m.ProductPage })),
);
const NewOrderPage = lazy(() =>
  import('../features/orders/NewOrderPage').then((m) => ({ default: m.NewOrderPage })),
);
const OrdersPage = lazy(() =>
  import('../features/orders/OrdersPage').then((m) => ({ default: m.OrdersPage })),
);
const OrderDetailPage = lazy(() =>
  import('../features/orders/OrderDetailPage').then((m) => ({ default: m.OrderDetailPage })),
);
const MyCommissionsPage = lazy(() =>
  import('../features/commissions/MyCommissionsPage').then((m) => ({
    default: m.MyCommissionsPage,
  })),
);
const AccountPage = lazy(() =>
  import('../features/seller/AccountPage').then((m) => ({ default: m.AccountPage })),
);
const SubscriptionPage = lazy(() =>
  import('../features/seller/SubscriptionPage').then((m) => ({ default: m.SubscriptionPage })),
);
const ReceiptPage = lazy(() =>
  import('../features/seller/ReceiptPage').then((m) => ({ default: m.ReceiptPage })),
);
const HelpPage = lazy(() =>
  import('../features/seller/HelpPage').then((m) => ({ default: m.HelpPage })),
);
const SellerTrainingPage = lazy(() =>
  import('../features/seller/TrainingPage').then((m) => ({ default: m.TrainingPage })),
);
const SellerMessagesPage = lazy(() =>
  import('../features/messages/SellerMessagesPage').then((m) => ({
    default: m.SellerMessagesPage,
  })),
);
const SellerDisputesPage = lazy(() =>
  import('../features/orders/DisputesPage').then((m) => ({ default: m.DisputesPage })),
);

const AdminLayout = lazy(() =>
  import('../layouts/AdminLayout').then((m) => ({ default: m.AdminLayout })),
);
const AdminHomePage = lazy(() =>
  import('../features/admin/AdminHomePage').then((m) => ({ default: m.AdminHomePage })),
);
const SellersPage = lazy(() =>
  import('../features/admin/sellers/SellersPage').then((m) => ({ default: m.SellersPage })),
);
const SellerDetailPage = lazy(() =>
  import('../features/admin/sellers/SellerDetailPage').then((m) => ({
    default: m.SellerDetailPage,
  })),
);
const AdminOrdersPage = lazy(() =>
  import('../features/admin/orders/AdminOrdersPage').then((m) => ({
    default: m.AdminOrdersPage,
  })),
);
const AdminOrderPage = lazy(() =>
  import('../features/admin/orders/AdminOrderPage').then((m) => ({ default: m.AdminOrderPage })),
);
const LabelPage = lazy(() =>
  import('../features/admin/orders/LabelPage').then((m) => ({ default: m.LabelPage })),
);
const DeliveriesPage = lazy(() =>
  import('../features/admin/deliveries/DeliveriesPage').then((m) => ({
    default: m.DeliveriesPage,
  })),
);
const OutsideListPage = lazy(() =>
  import('../features/admin/deliveries/OutsideListPage').then((m) => ({
    default: m.OutsideListPage,
  })),
);
const OutsideDeliveryPage = lazy(() =>
  import('../features/admin/deliveries/OutsideDeliveryPage').then((m) => ({
    default: m.OutsideDeliveryPage,
  })),
);
const DakarDeliveryPage = lazy(() =>
  import('../features/admin/deliveries/DakarDeliveryPage').then((m) => ({
    default: m.DakarDeliveryPage,
  })),
);
const AdminCommissionsPage = lazy(() =>
  import('../features/admin/AdminCommissionsPage').then((m) => ({
    default: m.AdminCommissionsPage,
  })),
);
const ProductsPage = lazy(() =>
  import('../features/admin/products/ProductsPage').then((m) => ({ default: m.ProductsPage })),
);
const ProductEditPage = lazy(() =>
  import('../features/admin/products/ProductEditPage').then((m) => ({
    default: m.ProductEditPage,
  })),
);
const ProductPreviewPage = lazy(() =>
  import('../features/admin/products/ProductPreviewPage').then((m) => ({
    default: m.ProductPreviewPage,
  })),
);
const SubscriptionsPage = lazy(() =>
  import('../features/admin/subscriptions/SubscriptionsPage').then((m) => ({
    default: m.SubscriptionsPage,
  })),
);
const CitiesPage = lazy(() =>
  import('../features/admin/CitiesPage').then((m) => ({ default: m.CitiesPage })),
);
const AdminTrainingPage = lazy(() =>
  import('../features/admin/TrainingPage').then((m) => ({ default: m.AdminTrainingPage })),
);
const AdminAnnouncementsPage = lazy(() =>
  import('../features/admin/AnnouncementsPage').then((m) => ({
    default: m.AdminAnnouncementsPage,
  })),
);
const StaffPage = lazy(() =>
  import('../features/admin/StaffPage').then((m) => ({ default: m.StaffPage })),
);
const AdminMessagesPage = lazy(() =>
  import('../features/messages/AdminMessagesPage').then((m) => ({
    default: m.AdminMessagesPage,
  })),
);
const CatalogOverviewPage = lazy(() =>
  import('../features/admin/CatalogOverviewPage').then((m) => ({
    default: m.CatalogOverviewPage,
  })),
);
const JournalPage = lazy(() =>
  import('../features/admin/JournalPage').then((m) => ({ default: m.JournalPage })),
);
const AdminDisputesPage = lazy(() =>
  import('../features/admin/disputes/DisputesPage').then((m) => ({
    default: m.AdminDisputesPage,
  })),
);
const SettingsPage = lazy(() =>
  import('../features/admin/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);

/**
 * Routes. Les redirections servent au confort : les droits sont imposés par l'API.
 * Les écrans sont codés sans maquette Figma et validés dans le navigateur (DEC-92).
 * Aucun code interne (DEC-xx, PD-xx…) ne doit apparaître à l'écran (DEC-89).
 */
export function AppRoutes() {
  return (
    <>
      <Toaster />
      <Suspense fallback={<Spinner page size={36} />}>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<PublicHomePage />} />
            <Route path="/comment-ca-marche" element={<HowItWorksPage />} />
            <Route path="/tarifs" element={<PricingPage />} />
            <Route path="/a-propos" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/mentions-legales" element={<LegalPage kind="mentions" />} />
            <Route path="/confidentialite" element={<LegalPage kind="confidentialite" />} />
            <Route path="/conditions" element={<TermsPage />} />
          </Route>
          <Route path="/inscription" element={<SignupPage />} />
          <Route path="/connexion" element={<LoginPage />} />
          <Route path="/mot-de-passe-oublie" element={<ForgotPasswordPage />} />
          <Route path="/mot-de-passe/nouveau" element={<ResetPasswordPage />} />
          <Route path="/confirmer-email" element={<ConfirmEmailPage />} />
          <Route path="/app" element={<SellerLayout />}>
            <Route index element={<HomePage />} />
            <Route path="catalogue" element={<CatalogPage />} />
            <Route path="catalogue/:productId" element={<ProductPage />} />
            <Route path="commandes/nouvelle" element={<NewOrderPage />} />
            <Route path="commandes" element={<OrdersPage />} />
            <Route path="commandes/:orderId" element={<OrderDetailPage />} />
            <Route path="commissions" element={<MyCommissionsPage />} />
            <Route path="compte" element={<AccountPage />} />
            <Route path="abonnement" element={<SubscriptionPage />} />
            <Route path="abonnement/recu/:number" element={<ReceiptPage />} />
            <Route path="aide" element={<HelpPage />} />
            <Route path="formations" element={<SellerTrainingPage />} />
            <Route path="messages" element={<SellerMessagesPage />} />
            <Route path="litiges" element={<SellerDisputesPage />} />
          </Route>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminHomePage />} />
            <Route path="vendeurs" element={<SellersPage />} />
            <Route path="vendeurs/:sellerId" element={<SellerDetailPage />} />
            <Route path="commandes" element={<AdminOrdersPage />} />
            <Route path="commandes/:orderId" element={<AdminOrderPage />} />
            <Route path="commandes/:orderId/etiquette" element={<LabelPage />} />
            <Route path="livraisons" element={<DeliveriesPage />} />
            <Route path="livraisons/hors-dakar" element={<OutsideListPage />} />
            <Route path="livraisons/hors-dakar/:orderId" element={<OutsideDeliveryPage />} />
            <Route path="livraisons/:orderId" element={<DakarDeliveryPage />} />
            <Route path="commissions" element={<AdminCommissionsPage />} />
            <Route path="produits" element={<ProductsPage />} />
            <Route path="produits/nouveau" element={<ProductEditPage />} />
            <Route path="produits/:productId" element={<ProductEditPage />} />
            <Route path="produits/:productId/apercu" element={<ProductPreviewPage />} />
            <Route path="abonnements" element={<SubscriptionsPage />} />
            <Route path="villes" element={<CitiesPage />} />
            <Route path="formations" element={<AdminTrainingPage />} />
            <Route path="communiques" element={<AdminAnnouncementsPage />} />
            <Route path="employes" element={<StaffPage />} />
            <Route path="messages" element={<AdminMessagesPage />} />
            <Route path="messages/:sellerId" element={<AdminMessagesPage />} />
            <Route path="stock-categories" element={<CatalogOverviewPage />} />
            <Route path="journal" element={<JournalPage />} />
            <Route path="litiges" element={<AdminDisputesPage />} />
            <Route path="reglages" element={<SettingsPage />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </>
  );
}
