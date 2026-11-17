import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';

import { AuthLayout } from '../../../layouts/AuthLayout';
import { omit } from '../../../shared/lib/omit';
import { focusFirstInvalid } from '../../../shared/ui/focus';
import { ApiError } from '../../../shared/api/client';
import {
  Button,
  Checkbox,
  ChoiceGroup,
  Notice,
  PasswordField,
  TextField,
} from '../../../shared/ui';
import { ensureCsrf, nextPathFor, signup } from '../api';
import { errorMessage, passwordProblem } from '../messages';
import { PHONE_PREFIX, phoneProblem, toInternational } from '../phone';

type LegalStatus = 'individual' | 'company';
type Errors = Partial<Record<'fullName' | 'phone' | 'password' | 'terms' | 'form', string>>;

/** SC-02 : inscription. Crée toujours un compte vendeur (le serveur l'impose). */
export function SignupPage() {
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [legalStatus, setLegalStatus] = useState<LegalStatus>('individual');
  const [password, setPassword] = useState('');
  const [terms, setTerms] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  function check(): Errors {
    const found: Errors = {};
    if (!fullName.trim()) found.fullName = 'Indiquez votre nom complet.';
    const phoneError = phoneProblem(phone);
    if (phoneError) found.phone = phoneError;
    const passwordError = passwordProblem(password);
    if (passwordError) found.password = passwordError;
    if (!terms) found.terms = 'Cochez cette case pour créer votre compte.';
    return found;
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const found = check();
    setErrors(found);
    if (Object.keys(found).length > 0) {
      focusFirstInvalid();
      return;
    }
    setBusy(true);
    try {
      await ensureCsrf();
      const me = await signup({
        full_name: fullName.trim(),
        phone: toInternational(phone),
        legal_status: legalStatus,
        password,
        accept_terms: terms,
      });
      void navigate(nextPathFor(me), { state: { codeSent: me.warning !== 'sms_unavailable' } });
    } catch (error) {
      const code = error instanceof ApiError ? error.code : '';
      const message = errorMessage(error);
      if (code === 'invalid_phone' || code === 'phone_taken') setErrors({ phone: message });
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
      title="Créer mon compte vendeur"
      subtitle="Vendez sans stock : VISEND livre, encaisse et vous verse votre commission."
    >
      {errors.form && <Notice tone="danger" title={errors.form} />}
      <form onSubmit={(e) => void onSubmit(e)} noValidate>
        <TextField
          label="Nom complet"
          autoComplete="name"
          hint="Tel qu’il figure sur votre pièce d’identité."
          value={fullName}
          error={errors.fullName}
          onChange={(e) => {
            setFullName(e.target.value);
            setErrors((e) => omit(e, 'fullName'));
          }}
        />
        <TextField
          label="Téléphone"
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          prefix={PHONE_PREFIX}
          placeholder="77 000 00 01"
          hint="Il servira à vous connecter. Un code de confirmation vous sera envoyé par SMS."
          value={phone}
          error={errors.phone}
          onChange={(e) => {
            setPhone(e.target.value);
            setErrors((e) => omit(e, 'phone'));
          }}
        />
        <ChoiceGroup
          legend="Vous êtes"
          name="legal_status"
          value={legalStatus}
          onChange={setLegalStatus}
          options={[
            { value: 'individual', label: 'Particulier' },
            { value: 'company', label: 'Entreprise' },
          ]}
        />
        <PasswordField
          label="Mot de passe"
          autoComplete="new-password"
          hint="8 caractères minimum. Évitez les mots de passe trop courants (123456, azerty…)."
          value={password}
          error={errors.password}
          onChange={(e) => {
            setPassword(e.target.value);
            setErrors((e) => omit(e, 'password'));
          }}
        />
        <Checkbox
          checked={terms}
          onChange={(checked) => {
            setTerms(checked);
            setErrors((e) => omit(e, 'terms'));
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
