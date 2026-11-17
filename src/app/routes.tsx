import { Navigate, Route, Routes } from 'react-router';

import { LoginPage } from '../features/auth/pages/LoginPage';
import { PendingPage } from '../features/auth/pages/PendingPage';
import { PhoneVerificationPage } from '../features/auth/pages/PhoneVerificationPage';
import { SignupPage } from '../features/auth/pages/SignupPage';
import { TermsPage } from '../features/auth/pages/TermsPage';
import { VerificationDocumentsPage } from '../features/auth/pages/VerificationDocumentsPage';

/**
 * Routes. Les redirections servent au confort : les droits sont imposés par l'API.
 * SC-02 à SC-05 sont codés sans maquette Figma par exception (DEC-86).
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
      <Route path="/app" element={<PendingPage />} />
      <Route path="/admin" element={<PendingPage />} />
      <Route path="*" element={<Navigate to="/connexion" replace />} />
    </Routes>
  );
}
