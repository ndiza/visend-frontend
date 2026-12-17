import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';

import { AuthIcon } from '../../../layouts/AuthIcon';
import { AuthLayout } from '../../../layouts/AuthLayout';
import { ApiError } from '../../../shared/api/client';
import { omit } from '../../../shared/lib/omit';
import { focusFirstInvalid } from '../../../shared/ui/focus';
import { Button, Notice, PasswordField, TextField } from '../../../shared/ui';
import { ensureCsrf, login, nextPathFor, resendEmailConfirmation } from '../api';
import { emailProblem, errorMessage } from '../messages';

type Errors = Partial<Record<'email' | 'password' | 'form', string>>;

interface LocationState {
  signedUp?: boolean;
  unverified?: boolean;
  email?: string;
}

/**
 * SC-05 : connexion par e-mail et mot de passe (DEC-116). Message d'erreur neutre.
 * DEC-175 : après l'inscription, la personne arrive ici avec un message de confirmation.
 * Une adresse pas encore confirmée refuse la connexion, avec un bouton pour renvoyer le lien.
 * Une session déjà ouverte avant la confirmation renvoie aussi ici (voir `SellerLayout`).
 */
export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state as LocationState | null) ?? null;
  const justSignedUp = Boolean(state?.signedUp);
  const [email, setEmail] = useState(state?.email ?? '');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [unverified, setUnverified] = useState(Boolean(state?.unverified));
  const [resendBusy, setResendBusy] = useState(false);
  const [resent, setResent] = useState(false);
  const [resendError, setResendError] = useState<string>();

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const found: Errors = {};
    const emailError = emailProblem(email);
    if (emailError) found.email = emailError;
    if (!password) found.password = 'Indiquez votre mot de passe.';
    setErrors(found);
    setUnverified(false);
    setResent(false);
    setResendError(undefined);
    if (Object.keys(found).length > 0) {
      focusFirstInvalid();
      return;
    }
    setBusy(true);
    try {
      await ensureCsrf();
      const me = await login(email.trim(), password);
      void navigate(nextPathFor(me));
    } catch (err) {
      if (err instanceof ApiError && err.code === 'email_not_verified') {
        setUnverified(true);
        setErrors({});
      } else {
        setErrors({ form: errorMessage(err) });
      }
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    if (resendBusy) return;
    setResendBusy(true);
    setResendError(undefined);
    try {
      await ensureCsrf();
      await resendEmailConfirmation(email.trim(), password);
      setResent(true);
    } catch (err) {
      setResendError(errorMessage(err));
    } finally {
      setResendBusy(false);
    }
  }

  return (
    <AuthLayout
      title="Connexion"
      subtitle="Bon retour ! Connectez-vous pour continuer."
      icon="user"
    >
      {justSignedUp && !unverified && (
        <Notice tone="success" title="Nous vous avons envoyé un e-mail">
          Cliquez sur le lien pour confirmer votre adresse.
        </Notice>
      )}
      {unverified ? (
        <Notice tone="danger" title="Confirmez d’abord votre adresse e-mail.">
          {resent ? (
            <span>Lien renvoyé : regardez votre boîte e-mail.</span>
          ) : (
            <>
              <Button
                type="button"
                variant="secondary"
                aria-busy={resendBusy}
                disabled={resendBusy}
                onClick={() => void resend()}
              >
                {resendBusy ? 'Envoi…' : 'Renvoyer l’e-mail'}
              </Button>
              {resendError && <p role="alert">{resendError}</p>}
            </>
          )}
        </Notice>
      ) : (
        errors.form && <Notice tone="danger" title={errors.form} />
      )}
      <form onSubmit={(e) => void onSubmit(e)} noValidate>
        <TextField
          label="E-mail"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          prefix={<AuthIcon name="mail" />}
          placeholder="awa@gmail.com"
          value={email}
          error={errors.email}
          onChange={(e) => {
            setEmail(e.target.value);
            setErrors((e) => omit(e, 'email'));
            setUnverified(false);
            setResent(false);
            setResendError(undefined);
          }}
        />
        <PasswordField
          label="Mot de passe"
          autoComplete="current-password"
          prefix={<AuthIcon name="lock" />}
          value={password}
          error={errors.password}
          onChange={(e) => {
            setPassword(e.target.value);
            setErrors((e) => omit(e, 'password'));
            setUnverified(false);
            setResent(false);
            setResendError(undefined);
          }}
        />
        <Link to="/mot-de-passe-oublie">Mot de passe oublié ?</Link>
        <Button type="submit" arrow aria-busy={busy}>
          {busy ? 'Connexion…' : 'Se connecter'}
        </Button>
      </form>
      <p>
        Pas encore de compte ? <Link to="/inscription">Créer un compte</Link>
      </p>
    </AuthLayout>
  );
}
