import { Route, Routes } from 'react-router';

import { AdminCommissionsPage } from '../features/admin/AdminCommissionsPage';
import { AdminHomePage } from '../features/admin/AdminHomePage';
import { CitiesPage } from '../features/admin/CitiesPage';
import { AdminAnnouncementsPage } from '../features/admin/AnnouncementsPage';
import { StaffPage } from '../features/admin/StaffPage';
import { AdminTrainingPage } from '../features/admin/TrainingPage';
import { CatalogOverviewPage } from '../features/admin/CatalogOverviewPage';
import { ProductPreviewPage } from '../features/admin/products/ProductPreviewPage';
import { AdminMessagesPage } from '../features/messages/AdminMessagesPage';
import { SellerMessagesPage } from '../features/messages/SellerMessagesPage';
import { JournalPage } from '../features/admin/JournalPage';
import { DakarDeliveryPage } from '../features/admin/deliveries/DakarDeliveryPage';
import { DeliveriesPage } from '../features/admin/deliveries/DeliveriesPage';
import { OutsideDeliveryPage } from '../features/admin/deliveries/OutsideDeliveryPage';
import { OutsideListPage } from '../features/admin/deliveries/OutsideListPage';
import { AdminOrderPage } from '../features/admin/orders/AdminOrderPage';
import { AdminOrdersPage } from '../features/admin/orders/AdminOrdersPage';
import { LabelPage } from '../features/admin/orders/LabelPage';
import { ProductEditPage } from '../features/admin/products/ProductEditPage';
import { ProductsPage } from '../features/admin/products/ProductsPage';
import { SellerDetailPage } from '../features/admin/sellers/SellerDetailPage';
import { SellersPage } from '../features/admin/sellers/SellersPage';
import { SettingsPage } from '../features/admin/SettingsPage';
import { SubscriptionsPage } from '../features/admin/subscriptions/SubscriptionsPage';
import { NotFoundPage } from '../features/public/NotFoundPage';
import { AboutPage } from '../features/public/AboutPage';
import { ContactPage } from '../features/public/ContactPage';
import { HowItWorksPage } from '../features/public/HowItWorksPage';
import { LegalPage } from '../features/public/LegalPage';
import { PricingPage } from '../features/public/PricingPage';
import { PublicHomePage } from '../features/public/PublicHomePage';
import { PublicLayout } from '../features/public/PublicLayout';
import {
  ConfirmEmailPage,
  ForgotPasswordPage,
  ResetPasswordPage,
} from '../features/auth/pages/EmailLinkPages';
import { LoginPage } from '../features/auth/pages/LoginPage';
import { SignupPage } from '../features/auth/pages/SignupPage';
import { TermsPage } from '../features/auth/pages/TermsPage';
import { CatalogPage } from '../features/catalog/CatalogPage';
import { ProductPage } from '../features/catalog/ProductPage';
import { MyCommissionsPage } from '../features/commissions/MyCommissionsPage';
import { HomePage } from '../features/home/HomePage';
import { NewOrderPage } from '../features/orders/NewOrderPage';
import { OrderDetailPage } from '../features/orders/OrderDetailPage';
import { OrdersPage } from '../features/orders/OrdersPage';
import { AccountPage } from '../features/seller/AccountPage';
import { SubscriptionPage } from '../features/seller/SubscriptionPage';
import { HelpPage } from '../features/seller/HelpPage';
import { TrainingPage } from '../features/seller/TrainingPage';
import { ReceiptPage } from '../features/seller/ReceiptPage';
import { DisputesPage } from '../features/orders/DisputesPage';
import { AdminDisputesPage } from '../features/admin/disputes/DisputesPage';
import { AdminLayout } from '../layouts/AdminLayout';
import { Toaster } from '../shared/ui/Toaster';
import { SellerLayout } from '../layouts/SellerLayout';

/**
 * Routes. Les redirections servent au confort : les droits sont imposés par l'API.
 * Les écrans sont codés sans maquette Figma et validés dans le navigateur (DEC-92).
 * Aucun code interne (DEC-xx, PD-xx…) ne doit apparaître à l'écran (DEC-89).
 */
export function AppRoutes() {
  return (
    <>
      <Toaster />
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
          <Route path="formations" element={<TrainingPage />} />
          <Route path="messages" element={<SellerMessagesPage />} />
          <Route path="litiges" element={<DisputesPage />} />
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
    </>
  );
}
