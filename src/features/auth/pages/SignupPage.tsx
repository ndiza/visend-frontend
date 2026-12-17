import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';

import { AuthIcon } from '../../../layouts/AuthIcon';
import { AuthLayout } from '../../../layouts/AuthLayout';
import { omit } from '../../../shared/lib/omit';
import { focusFirstInvalid } from '../../../shared/ui/focus';
import { Button, Checkbox, Notice, PasswordField, TextField } from '../../../shared/ui';
import { ApiError } from '../../../shared/api/client';
import { ensureCsrf, signup } from '../api';
import { emailProblem, errorMessage, passwordProblem } from '../messages';
import { PHONE_PREFIX, phoneProblem, toInternational } from '../phone';

type Field = 'fullName' | 'email' | 'phone' | 'password' | 'confirm' | 'terms' | 'form';
type Errors = Partial<Record<Field, string>>;

/**
 * SC-02 : inscription (DEC-116). Nom, e-mail, téléphone, mot de passe et sa confirmation.
 * DEC-175 : la connexion attend la confirmation de l'adresse par le lien reçu par e-mail ;
 * on renvoie donc vers la page de connexion plutôt que dans l'espace vendeur.
 */
export function SignupPage() {
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [terms, setTerms] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  const clear = (field: Field) => setErrors((e) => omit(e, field));

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const found: Errors = {};
    if (!fullName.trim()) found.fullName = 'Indiquez votre nom complet.';
    const emailError = emailProblem(email);
    if (emailError) found.email = emailError;
    const phoneError = phoneProblem(phone);
    if (phoneError) found.phone = phoneError;
    const passwordError = passwordProblem(password);
    if (passwordError) found.password = passwordError;
    if (!confirm) found.confirm = 'Retapez votre mot de passe.';
    else if (confirm !== password) found.confirm = 'Les deux mots de passe ne sont pas identiques.';
    if (!terms) found.terms = 'Cochez cette case pour créer votre compte.';
    setErrors(found);
    if (Object.keys(found).length > 0) {
      focusFirstInvalid();
      return;
    }
    setBusy(true);
    try {
      await ensureCsrf();
      await signup({
        full_name: fullName.trim(),
        email: email.trim(),
        phone: toInternational(phone),
        password,
        password_confirm: confirm,
        accept_terms: terms,
      });
      // DEC-175 : pas de connexion automatique, l'adresse doit d'abord être confirmée.
      void navigate('/connexion', { state: { signedUp: true } });
    } catch (err) {
      const message = errorMessage(err);
      const code = err instanceof ApiError ? err.code : '';
      if (code === 'email_taken' || code === 'invalid_email') setErrors({ email: message });
      else if (code === 'phone_taken' || code === 'invalid_phone') setErrors({ phone: message });
      else if (code === 'weak_password') setErrors({ password: message });
      else if (code === 'terms_required') setErrors({ terms: message });
      else setErrors({ form: message });
      focusFirstInvalid();
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title="Inscription"
      subtitle="Créez votre compte vendeur en une minute."
      icon="userPlus"
    >
      {errors.form && <Notice tone="danger" title={errors.form} />}
      <form onSubmit={(e) => void onSubmit(e)} noValidate>
        <TextField
          label="Nom complet"
          autoComplete="name"
          prefix={<AuthIcon name="user" />}
          placeholder="Awa Diop"
          value={fullName}
          error={errors.fullName}
          onChange={(e) => {
            setFullName(e.target.value);
            clear('fullName');
          }}
        />
        <TextField
          label="E-mail"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          prefix={<AuthIcon name="mail" />}
          placeholder="awa@gmail.com"
          hint="Pour vous connecter et recevoir le lien de confirmation."
          value={email}
          error={errors.email}
          onChange={(e) => {
            setEmail(e.target.value);
            clear('email');
          }}
        />
        <TextField
          label="Téléphone WhatsApp"
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          prefix={PHONE_PREFIX}
          placeholder="77 000 00 01"
          hint="Vos clients vous écriront sur ce numéro depuis les produits que vous partagez."
          value={phone}
          error={errors.phone}
          onChange={(e) => {
            setPhone(e.target.value);
            clear('phone');
          }}
        />
        <PasswordField
          label="Mot de passe"
          autoComplete="new-password"
          prefix={<AuthIcon name="lock" />}
          hint="8 caractères minimum. Évitez les mots de passe trop courants (123456, azerty…)."
          value={password}
          error={errors.password}
          onChange={(e) => {
            setPassword(e.target.value);
            clear('password');
          }}
        />
        <PasswordField
          label="Confirmer le mot de passe"
          autoComplete="new-password"
          prefix={<AuthIcon name="lock" />}
          value={confirm}
          error={errors.confirm}
          onChange={(e) => {
            setConfirm(e.target.value);
            clear('confirm');
          }}
        />
        <Checkbox
          checked={terms}
          onChange={(checked) => {
            setTerms(checked);
            clear('terms');
          }}
          error={errors.terms}
        >
          J’accepte les{' '}
          <Link to="/conditions" target="_blank" rel="noopener">
            conditions d’utilisation
          </Link>
        </Checkbox>
        <Button type="submit" arrow aria-busy={busy}>
          {busy ? 'Création…' : 'Créer mon compte'}
        </Button>
      </form>
      <p>
        Déjà inscrit ? <Link to="/connexion">Se connecter</Link>
      </p>
    </AuthLayout>
  );
}
