import { useEffect, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { useNavigate } from 'react-router';

import { AuthLayout } from '../../../layouts/AuthLayout';
import { omit } from '../../../shared/lib/omit';
import { focusFirstInvalid } from '../../../shared/ui/focus';
import { Button, ChoiceGroup, FileField, Notice, TextField } from '../../../shared/ui';
import { nextPathFor, submitDocuments } from '../api';
import { errorMessage } from '../messages';
import { formatLocal, PHONE_PREFIX, phoneProblem, toInternational, withoutPrefix } from '../phone';
import { useMe } from '../useMe';

type Wallet = 'wave' | 'orange_money';
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 10 * 1024 * 1024; // aligné sur le backend

/** SC-04 — CNI (privée) et compte Wave / Orange Money au nom du vendeur (DEC-75). */
export function VerificationDocumentsPage() {
  const navigate = useNavigate();
  const { me } = useMe();
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string>();
  const [wallet, setWallet] = useState<Wallet>('wave');
  // null = pas encore modifié : on affiche la valeur du compte (pré-remplissage).
  const [phoneInput, setPayoutPhone] = useState<string | null>(null);
  const [nameInput, setAccountName] = useState<string | null>(null);
  const payoutPhone = phoneInput ?? formatLocal(withoutPrefix(me?.seller?.phone ?? ''));
  const accountName = nameInput ?? me?.seller?.full_name ?? '';
  const [error, setError] = useState<string>();
  const [fieldErrors, setFieldErrors] = useState<{ phone?: string; name?: string }>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!me?.seller) return;
    if (!me.seller.phone_verified) void navigate(nextPathFor(me), { replace: true });
  }, [me, navigate]);

  function onFile(event: ChangeEvent<HTMLInputElement>) {
    const picked = event.target.files?.[0] ?? null;
    setFileError(undefined);
    if (picked && !ACCEPTED.includes(picked.type)) {
      setFileError('Format refusé : JPG, PNG ou WebP.');
      setFile(null);
    } else if (picked && picked.size > MAX_BYTES) {
      setFileError('Photo trop lourde : 10 Mo maximum.');
      setFile(null);
    } else {
      setFile(picked);
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const found: { phone?: string; name?: string } = {};
    const phoneError = phoneProblem(payoutPhone);
    if (phoneError)
      found.phone = phoneError.replace('votre numéro de téléphone', 'le numéro du compte');
    if (!accountName.trim()) found.name = 'Indiquez le nom du titulaire du compte.';
    setFieldErrors(found);
    if (!file && !fileError) setFileError('Ajoutez la photo de votre CNI.');
    if (!file || Object.keys(found).length > 0) {
      focusFirstInvalid();
      return;
    }
    setError(undefined);
    setBusy(true);
    try {
      const updated = await submitDocuments({
        idDocument: file,
        wallet,
        payoutPhone: toInternational(payoutPhone),
        accountName: accountName.trim(),
      });
      void navigate(nextPathFor(updated));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const rejected = me?.seller?.status === 'rejected';
  return (
    <AuthLayout
      title="Vérification de votre compte"
      subtitle="Dernière étape avant votre première commande."
    >
      {rejected && (
        <Notice tone="danger" title="Votre demande a été refusée">
          Motif : {me.seller?.review_note || 'non précisé'}. Corrigez puis renvoyez vos
          informations.
        </Notice>
      )}
      {error && <Notice tone="danger" title={error} />}
      <form onSubmit={(e) => void onSubmit(e)} noValidate>
        <FileField
          label="Photo de votre carte d’identité (CNI)"
          file={file}
          accept={ACCEPTED.join(',')}
          hint="JPG, PNG ou WebP · 10 Mo maximum · bien lisible. Sur téléphone, vous pouvez prendre la photo directement."
          error={fileError}
          onChange={onFile}
        />
        <Notice title="Votre CNI reste privée">
          Elle n’est visible que par l’équipe Access Digital Groupe, pour vérifier votre identité.
        </Notice>
        <ChoiceGroup
          legend="Compte pour recevoir vos commissions"
          name="wallet"
          value={wallet}
          onChange={setWallet}
          options={[
            { value: 'wave', label: 'Wave' },
            { value: 'orange_money', label: 'Orange Money' },
          ]}
        />
        <TextField
          label="Numéro du compte"
          type="tel"
          inputMode="numeric"
          prefix={PHONE_PREFIX}
          error={fieldErrors.phone}
          value={payoutPhone}
          onChange={(e) => {
            setPayoutPhone(e.target.value);
            setFieldErrors((f) => omit(f, 'phone'));
          }}
        />
        <TextField
          label="Nom du titulaire"
          hint="Le compte doit être à votre nom : il sera comparé à votre CNI."
          error={fieldErrors.name}
          value={accountName}
          onChange={(e) => {
            setAccountName(e.target.value);
            setFieldErrors((f) => omit(f, 'name'));
          }}
        />
        <Button type="submit" arrow aria-busy={busy}>
          {busy ? 'Envoi…' : 'Envoyer pour validation'}
        </Button>
      </form>
    </AuthLayout>
  );
}
