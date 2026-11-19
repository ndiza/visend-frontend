import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';

import { AuthIcon } from '../../../layouts/AuthIcon';
import { AuthLayout } from '../../../layouts/AuthLayout';
import { omit } from '../../../shared/lib/omit';
import { focusFirstInvalid } from '../../../shared/ui/focus';
import { Button, Notice, PasswordField, TextField } from '../../../shared/ui';
import { ensureCsrf, login, nextPathFor } from '../api';
import { emailProblem, errorMessage } from '../messages';

type Errors = Partial<Record<'email' | 'password' | 'form', string>>;

/** SC-05 : connexion par e-mail et mot de passe (DEC-116). Message d'erreur neutre. */
export function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const found: Errors = {};
    const emailError = emailProblem(email);
    if (emailError) found.email = emailError;
    if (!password) found.password = 'Indiquez votre mot de passe.';
    setErrors(found);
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
      setErrors({ form: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title="Connexion"
      subtitle="Bon retour ! Connectez-vous pour continuer."
      icon="user"
    >
      {errors.form && <Notice tone="danger" title={errors.form} />}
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
