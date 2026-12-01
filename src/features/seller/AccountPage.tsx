import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';

import { ApiError } from '../../shared/api/client';
import { formatDate } from '../../shared/lib/date';
import { notify } from '../../shared/ui/notify';
import { Button, Card, ChoiceGroup, Notice, TextField } from '../../shared/ui';
import { logout, resendEmailConfirmation, savePayoutAccount } from '../auth/api';
import { errorMessage } from '../auth/messages';
import { formatInternational, PHONE_PREFIX, phoneProblem, toInternational } from '../auth/phone';
import { useSeller } from './SellerContext';
import styles from './SellerPages.module.css';

const WALLET_LABEL: Record<string, string> = { wave: 'Wave', orange_money: 'Orange Money' };
type Wallet = 'wave' | 'orange_money';

/**
 * Onglet « Compte » : identité, e-mail (confirmation), compte de versement Wave / Orange
 * Money (DEC-116 : renseigné ici, obligatoire avant le premier versement), déconnexion.
 */
export function AccountPage() {
  const { me, updateMe, access } = useSeller();
  const navigate = useNavigate();
  const seller = me.seller;
  const [editing, setEditing] = useState(!seller?.payout_set);
  const [wallet, setWallet] = useState<Wallet>(
    seller?.payout_wallet === 'orange_money' ? 'orange_money' : 'wave',
  );
  const [phone, setPhone] = useState('');
  const [holder, setHolder] = useState(seller?.full_name ?? '');
  const [errors, setErrors] = useState<{ phone?: string; holder?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  const [resent, setResent] = useState(false);

  async function onLogout() {
    await logout().catch(() => undefined);
    void navigate('/connexion');
  }

  async function savePayout(event: FormEvent) {
    event.preventDefault();
    const found: typeof errors = {};
    const phoneError = phoneProblem(phone);
    if (phoneError) found.phone = phoneError;
    if (!holder.trim()) found.holder = 'Indiquez le nom du titulaire du compte.';
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setBusy(true);
    try {
      const updated = await savePayoutAccount({
        wallet,
        phone: toInternational(phone),
        account_name: holder.trim(),
      });
      updateMe?.(updated);
      setEditing(false);
      notify('Compte de versement enregistré.');
    } catch (err) {
      setErrors({
        form: err instanceof ApiError ? errorMessage(err) : 'L’enregistrement n’a pas abouti.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    await resendEmailConfirmation().catch(() => undefined);
    setResent(true);
    notify('Lien de confirmation renvoyé : regardez votre boîte e-mail.');
  }

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Mon compte</h1>
      <Card>
        <dl className={styles.rows}>
          <div>
            <dt>Nom</dt>
            <dd>{seller?.full_name}</dd>
          </div>
          <div>
            <dt>E-mail</dt>
            <dd>
              {me.email || '—'}
              {seller?.email_verified === false && ' (non confirmé)'}
            </dd>
          </div>
          <div>
            <dt>Téléphone WhatsApp</dt>
            <dd>{seller ? formatInternational(seller.phone) : ''}</dd>
          </div>
        </dl>
        {seller?.email_verified === false && (
          <Button variant="secondary" disabled={resent} onClick={() => void resend()}>
            {resent ? 'Lien renvoyé' : 'Renvoyer le lien de confirmation'}
          </Button>
        )}
      </Card>

      <Card>
        <h2 className={styles.subtitle}>Mon abonnement</h2>
        <p className={styles.muted}>
          {access.level !== null && access.subscription_state !== 'none'
            ? `Niveau ${access.level}${access.ends_at ? `, jusqu’au ${formatDate(access.ends_at)}` : ''}.`
            : 'Aucun abonnement pour le moment.'}
        </p>
        <Link to="/app/abonnement" className={styles.link}>
          Voir tous les abonnements
        </Link>
        <Link to="/app/formations" className={styles.link}>
          Mes formations
        </Link>
      </Card>

      <Card>
        <h2 className={styles.subtitle}>Besoin d’aide ?</h2>
        <p className={styles.muted}>Réponses aux questions fréquentes et contact WhatsApp.</p>
        <Link to="/app/aide" className={styles.link}>
          Ouvrir l’aide
        </Link>
        <Link to="/app/messages" className={styles.link}>
          Écrire à l’équipe ADG
        </Link>
        <Link to="/app/litiges" className={styles.link}>
          Mes litiges
        </Link>
      </Card>

      <Card>
        <h2 className={styles.subtitle}>Recevoir mes commissions</h2>
        {!editing && seller?.payout_set ? (
          <>
            <p className={styles.muted}>
              Versées sur votre compte {WALLET_LABEL[seller.payout_wallet] ?? ''}.
            </p>
            <Button variant="secondary" onClick={() => setEditing(true)}>
              Modifier le compte
            </Button>
          </>
        ) : (
          <form className={styles.form} onSubmit={(e) => void savePayout(e)} noValidate>
            {!seller?.payout_set && (
              <Notice tone="warning" title="Compte de versement manquant">
                Ajoutez-le pour recevoir vos commissions : aucun versement n’est possible sans lui.
              </Notice>
            )}
            {errors.form && <Notice tone="danger" title={errors.form} />}
            <ChoiceGroup
              legend="Service"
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
              placeholder="77 000 00 01"
              value={phone}
              error={errors.phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            <TextField
              label="Nom du titulaire"
              hint="Le compte doit être à votre nom."
              value={holder}
              error={errors.holder}
              onChange={(e) => setHolder(e.target.value)}
            />
            <Button type="submit" arrow aria-busy={busy}>
              {busy ? 'Enregistrement…' : 'Enregistrer le compte'}
            </Button>
          </form>
        )}
      </Card>

      <p className={styles.muted}>
        <Link to="/" className={styles.link}>
          Voir le site Access Digital Groupe
        </Link>{' '}
        (vous restez connecté)
      </p>
      <Button variant="secondary" onClick={() => void onLogout()}>
        Se déconnecter
      </Button>
    </div>
  );
}
