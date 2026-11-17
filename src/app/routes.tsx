import { Navigate, Route, Routes } from 'react-router';

import { LoginPage } from '../features/auth/pages/LoginPage';
import { PendingPage } from '../features/auth/pages/PendingPage';
import { PhoneVerificationPage } from '../features/auth/pages/PhoneVerificationPage';
import { SignupPage } from '../features/auth/pages/SignupPage';
import { TermsPage } from '../features/auth/pages/TermsPage';
import { VerificationDocumentsPage } from '../features/auth/pages/VerificationDocumentsPage';
import { HomePage } from '../features/home/HomePage';
import { AccountPage } from '../features/seller/AccountPage';
import { ComingSoonPage } from '../features/seller/ComingSoonPage';
import { SellerLayout } from '../layouts/SellerLayout';

/**
 * Routes. Les redirections servent au confort : les droits sont imposés par l'API.
 * Les écrans sont codés sans maquette Figma et validés dans le navigateur (DEC-92).
 * Aucun code interne (DEC-xx, PD-xx…) ne doit apparaître à l'écran (DEC-89).
 */
export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/connexion" replace />} />
      <Route path="/inscription" element={<SignupPage />} />
      <Route path="/connexion" element={<LoginPage />} />
      <Route path="/verification-telephone" element={<PhoneVerificationPage />} />
      <Route path="/verification-compte" element={<VerificationDocumentsPage />} />
      <Route path="/conditions" element={<TermsPage />} />
      <Route path="/app" element={<SellerLayout />}>
        <Route index element={<HomePage />} />
        <Route path="catalogue" element={<ComingSoonPage title="Catalogue" />} />
        <Route path="commandes" element={<ComingSoonPage title="Mes commandes" />} />
        <Route path="commissions" element={<ComingSoonPage title="Mes commissions" />} />
        <Route path="compte" element={<AccountPage />} />
      </Route>
      <Route path="/admin" element={<PendingPage />} />
      <Route path="*" element={<Navigate to="/connexion" replace />} />
    </Routes>
  );
}
