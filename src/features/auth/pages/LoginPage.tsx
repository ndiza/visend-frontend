import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';

import { AuthLayout } from '../../../layouts/AuthLayout';
import { omit } from '../../../shared/lib/omit';
import { focusFirstInvalid } from '../../../shared/ui/focus';
import { whatsappUrl } from '../../../shared/lib/support';
import { Button, Notice, PasswordField, TextField } from '../../../shared/ui';
import { ensureCsrf, login, nextPathFor } from '../api';
import { errorMessage } from '../messages';
import { PHONE_PREFIX, phoneProblem, toInternational } from '../phone';

type Errors = Partial<Record<'identifier' | 'password' | 'form', string>>;

/**
 * Un identifiant avec des lettres est un compte d'équipe (admin) : envoyé tel quel.
 * Sinon c'est un numéro de vendeur, complété par +221.
 */
const isStaffLogin = (value: string) => /[a-z]/i.test(value);

/** SC-05 : connexion. Message d'erreur neutre, tentatives limitées par le serveur. */
export function LoginPage() {
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const support = whatsappUrl();

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const found: Errors = {};
    if (!isStaffLogin(identifier)) {
      const phoneError = phoneProblem(identifier);
      if (phoneError) found.identifier = phoneError;
    }
    if (!password) found.password = 'Indiquez votre mot de passe.';
    setErrors(found);
    if (Object.keys(found).length > 0) {
      focusFirstInvalid();
      return;
    }
    setBusy(true);
    try {
      await ensureCsrf();
      const sent = isStaffLogin(identifier) ? identifier.trim() : toInternational(identifier);
      const me = await login(sent, password);
      void navigate(nextPathFor(me));
    } catch (err) {
      setErrors({ form: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title="Bon retour !"
      subtitle="Connectez-vous pour suivre vos commandes et vos commissions."
    >
      {errors.form && (
        <Notice tone="danger" title={errors.form}>
          Vérifiez votre numéro et votre mot de passe.
        </Notice>
      )}
      <form onSubmit={(e) => void onSubmit(e)} noValidate>
        <TextField
          label="Téléphone"
          type="tel"
          inputMode="numeric"
          autoComplete="username"
          prefix={PHONE_PREFIX}
          placeholder="77 000 00 01"
          value={identifier}
          error={errors.identifier}
          onChange={(e) => {
            setIdentifier(e.target.value);
            setErrors((e) => omit(e, 'identifier'));
          }}
        />
        <PasswordField
          label="Mot de passe"
          autoComplete="current-password"
          value={password}
          error={errors.password}
          onChange={(e) => {
            setPassword(e.target.value);
            setErrors((e) => omit(e, 'password'));
          }}
        />
        <Button type="submit" arrow aria-busy={busy}>
          {busy ? 'Connexion…' : 'Se connecter'}
        </Button>
      </form>
      <Notice title="Mot de passe oublié ?">
        {support ? (
          <a href={support} target="_blank" rel="noopener noreferrer">
            Contactez-nous sur WhatsApp
          </a>
        ) : (
          'Contactez-nous sur WhatsApp.'
        )}
      </Notice>
      <p>
        Pas encore de compte ? <Link to="/inscription">Créer un compte</Link>
      </p>
    </AuthLayout>
  );
}
