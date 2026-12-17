import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';

import { AuthIcon } from '../../../layouts/AuthIcon';
import { AuthLayout } from '../../../layouts/AuthLayout';
import { focusFirstInvalid } from '../../../shared/ui/focus';
import { Button, Notice, PasswordField, TextField } from '../../../shared/ui';
import { confirmEmail, ensureCsrf, forgotPassword, resetPassword } from '../api';
import { emailProblem, errorMessage, passwordProblem } from '../messages';

/** Mot de passe oublié (DEC-116) : un lien est envoyé par e-mail, sans dire si le compte existe. */
export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string>();
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const problem = emailProblem(email);
    setError(problem);
    if (problem) {
      focusFirstInvalid();
      return;
    }
    setBusy(true);
    try {
      await ensureCsrf();
      await forgotPassword(email.trim());
      setSent(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title="Mot de passe oublié"
      subtitle="Indiquez votre e-mail : nous vous envoyons un lien pour en choisir un nouveau."
      icon="key"
    >
      {sent ? (
        <Notice tone="success" title="Vérifiez votre boîte e-mail">
          Si un compte existe pour cette adresse, un lien vient d’être envoyé. Pensez à regarder
          dans les courriers indésirables.
        </Notice>
      ) : (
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
            error={error}
            onChange={(e) => {
              setEmail(e.target.value);
              setError(undefined);
            }}
          />
          <Button type="submit" arrow aria-busy={busy}>
            {busy ? 'Envoi…' : 'Recevoir le lien'}
          </Button>
        </form>
      )}
      <p>
        <Link to="/connexion">Retour à la connexion</Link>
      </p>
    </AuthLayout>
  );
}

/** Nouveau mot de passe, depuis le lien reçu par e-mail (?uid=…&jeton=…). */
export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const uid = params.get('uid') ?? '';
  const token = params.get('jeton') ?? '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<{ password?: string; confirm?: string; form?: string }>({});
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const found: typeof errors = {};
    const problem = passwordProblem(password);
    if (problem) found.password = problem;
    if (confirm !== password) found.confirm = 'Les deux mots de passe ne sont pas identiques.';
    setErrors(found);
    if (Object.keys(found).length > 0) {
      focusFirstInvalid();
      return;
    }
    setBusy(true);
    try {
      await ensureCsrf();
      await resetPassword({ uid, token, password, password_confirm: confirm });
      setDone(true);
    } catch (err) {
      setErrors({ form: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout title="Nouveau mot de passe" icon="lock">
      {done ? (
        <>
          <Notice tone="success" title="Mot de passe changé">
            Vous pouvez maintenant vous connecter avec votre nouveau mot de passe.
          </Notice>
          <p>
            <Link to="/connexion">Se connecter</Link>
          </p>
        </>
      ) : !uid || !token ? (
        <Notice tone="danger" title="Ce lien est incomplet">
          <Link to="/mot-de-passe-oublie">Demander un nouveau lien</Link>
        </Notice>
      ) : (
        <>
          {errors.form && (
            <Notice tone="danger" title={errors.form}>
              <Link to="/mot-de-passe-oublie">Demander un nouveau lien</Link>
            </Notice>
          )}
          <form onSubmit={(e) => void onSubmit(e)} noValidate>
            <PasswordField
              label="Nouveau mot de passe"
              autoComplete="new-password"
              prefix={<AuthIcon name="lock" />}
              hint="8 caractères minimum."
              value={password}
              error={errors.password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <PasswordField
              label="Confirmer le mot de passe"
              autoComplete="new-password"
              prefix={<AuthIcon name="lock" />}
              value={confirm}
              error={errors.confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
            <Button type="submit" arrow aria-busy={busy}>
              {busy ? 'Enregistrement…' : 'Enregistrer'}
            </Button>
          </form>
        </>
      )}
    </AuthLayout>
  );
}

/**
 * Lien de confirmation de l'e-mail (?jeton=…) : confirmé dès l'ouverture de la page.
 * DEC-175 : la confirmation ne connecte pas ; on invite à se connecter ensuite.
 */
export function ConfirmEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('jeton') ?? '';
  const [state, setState] = useState<'working' | 'done' | 'failed'>(token ? 'working' : 'failed');
  const [message, setMessage] = useState<string>();
  const sent = useRef(false);

  useEffect(() => {
    if (!token || sent.current) return;
    sent.current = true; // une seule fois, même en double rendu de développement
    ensureCsrf()
      .then(() => confirmEmail(token))
      .then(() => setState('done'))
      .catch((err: unknown) => {
        setMessage(errorMessage(err));
        setState('failed');
      });
  }, [token]);

  return (
    <AuthLayout title="Confirmation de l’e-mail" icon="check">
      {state === 'working' && <p role="status">Confirmation en cours…</p>}
      {state === 'done' && <Notice tone="success" title="Adresse confirmée" />}
      {state === 'failed' && (
        <Notice tone="danger" title={message ?? 'Ce lien est invalide ou a expiré.'}>
          Connectez-vous : un nouveau lien pourra être renvoyé depuis la page de connexion.
        </Notice>
      )}
      <p>
        <Link to="/connexion">Se connecter</Link>
      </p>
    </AuthLayout>
  );
}
