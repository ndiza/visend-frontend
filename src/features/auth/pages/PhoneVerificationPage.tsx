import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router';

import { AuthLayout } from '../../../layouts/AuthLayout';
import { focusFirstInvalid } from '../../../shared/ui/focus';
import { ApiError } from '../../../shared/api/client';
import { Button, Notice, TextField } from '../../../shared/ui';
import { nextPathFor, resendCode, verifyPhone } from '../api';
import { errorMessage } from '../messages';
import { formatInternational } from '../phone';
import { useMe } from '../useMe';

const RESEND_DELAY_SECONDS = 60; // aligné sur PHONE_CODE_RESEND_SECONDS du backend

/** SC-03 — Code SMS : 6 chiffres, valable 10 min, 5 essais, renvoi après 60 s (DEC-75). */
export function PhoneVerificationPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { me } = useMe();
  // Juste après l'inscription, un code vient de partir : le renvoi attend 60 s.
  const codeJustSent = (location.state as { codeSent?: boolean } | null)?.codeSent === true;
  const [code, setCode] = useState('');
  const [error, setError] = useState<string>();
  const [info, setInfo] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(codeJustSent ? RESEND_DELAY_SECONDS : 0);

  useEffect(() => {
    if (me?.seller?.phone_verified) void navigate(nextPathFor(me), { replace: true });
  }, [me, navigate]);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setInfo(undefined);
    if (code.length !== 6) {
      setError(code ? 'Le code a 6 chiffres.' : 'Saisissez le code reçu par SMS.');
      focusFirstInvalid();
      return;
    }
    setError(undefined);
    setBusy(true);
    try {
      const updated = await verifyPhone(code);
      void navigate(nextPathFor(updated));
    } catch (err) {
      let message = errorMessage(err);
      if (err instanceof ApiError && err.code === 'invalid_code') {
        const left = err.details.attempts_left;
        if (typeof left === 'number')
          message = `Code incorrect · ${left} essai${left > 1 ? 's' : ''} restant${left > 1 ? 's' : ''}.`;
      }
      setError(message);
    } finally {
      setBusy(false);
    }
  }

  async function onResend() {
    setError(undefined);
    try {
      await resendCode();
      setInfo('Nouveau code envoyé.');
      setCode('');
      setWait(RESEND_DELAY_SECONDS);
    } catch (err) {
      if (err instanceof ApiError && typeof err.details.retry_after_seconds === 'number') {
        setWait(err.details.retry_after_seconds);
      }
      setError(errorMessage(err));
    }
  }

  const phone = me?.seller ? formatInternational(me.seller.phone) : 'votre numéro';
  return (
    <AuthLayout
      title="Confirmez votre numéro"
      subtitle={`Nous avons envoyé un code à 6 chiffres au ${phone}.`}
    >
      {info && <Notice tone="success" title={info} />}
      <form onSubmit={(e) => void onSubmit(e)} noValidate>
        <TextField
          label="Code reçu par SMS"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          pattern="[0-9]{6}"
          hint="Le code est valable 10 minutes."
          value={code}
          error={error}
          onChange={(e) => {
            setCode(e.target.value.replace(/\D/g, '').slice(0, 6));
            setError(undefined);
          }}
        />
        <Button type="submit" arrow aria-busy={busy}>
          {busy ? 'Vérification…' : 'Confirmer'}
        </Button>
      </form>
      <Button variant="secondary" disabled={wait > 0} onClick={() => void onResend()}>
        {wait > 0
          ? `Renvoyer un code dans ${Math.floor(wait / 60)}:${String(wait % 60).padStart(2, '0')}`
          : 'Renvoyer un code'}
      </Button>
    </AuthLayout>
  );
}
