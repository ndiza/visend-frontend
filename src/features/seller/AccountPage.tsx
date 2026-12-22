import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';

import { ApiError } from '../../shared/api/client';
import { formatDate, formatDayTime, formatTime } from '../../shared/lib/date';
import { notify } from '../../shared/ui/notify';
import { Button, Card, ChoiceGroup, Notice, TextField } from '../../shared/ui';
import {
  confirmPayoutAccountChange,
  logout,
  requestPayoutAccountChange,
  resendPayoutAccountChangeCode,
  savePayoutAccount,
} from '../auth/api';
import type { PayoutChangeRequest } from '../auth/api';
import { errorMessage } from '../auth/messages';
import { formatInternational, PHONE_PREFIX, phoneProblem, toInternational } from '../auth/phone';
import { useSeller } from './SellerContext';
import styles from './SellerPages.module.css';
import { usePageTitle } from '../../shared/lib/usePageTitle';

const WALLET_LABEL: Record<string, string> = { wave: 'Wave', orange_money: 'Orange Money' };
type Wallet = 'wave' | 'orange_money';

/**
 * Onglet « Compte » : identité, e-mail (confirmation), compte de versement Wave / Orange
 * Money (DEC-116 : renseigné ici, obligatoire avant le premier versement), déconnexion.
 * DEC-158 : le premier compte s'enregistre en un appel ; un compte déjà enregistré se change en
 * 2 étapes (mot de passe, puis code reçu par e-mail), avec un blocage de 72 h sur le versement.
 */
export function AccountPage() {
  usePageTitle('Mon compte');
  const { me, updateMe, access } = useSeller();
  const navigate = useNavigate();
  const seller = me.seller;
  const hasAccount = Boolean(seller?.payout_set);
  // Relecture du 22/12 (B1, B5) : suspendu, le serveur refuse tout changement (403
  // `account_suspended`, DEC-163) ; on ne rouvre donc pas le formulaire pour rien.
  const suspended = seller?.status === 'suspended';
  const [editing, setEditing] = useState(!hasAccount && !suspended);
  const [wallet, setWallet] = useState<Wallet>(
    seller?.payout_wallet === 'orange_money' ? 'orange_money' : 'wave',
  );
  const [phone, setPhone] = useState('');
  const [holder, setHolder] = useState(seller?.full_name ?? '');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{
    phone?: string;
    holder?: string;
    password?: string;
    form?: string;
  }>({});
  const [busy, setBusy] = useState(false);

  // DEC-158, étape 2 : code reçu par e-mail pour confirmer un changement de compte existant.
  const [pending, setPending] = useState<PayoutChangeRequest | null>(null);
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<string>();
  const [attemptsLeft, setAttemptsLeft] = useState<number>();
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = window.setInterval(() => setResendIn((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [resendIn]);

  const holdUntil = seller?.payout_hold_until;
  const payoutHold = Boolean(holdUntil && new Date(holdUntil) > new Date());

  /** Relecture du 08/12 (important 13) : un verrou (trop d'essais) indique sa date de fin. */
  function describeError(err: unknown, fallback: string): string {
    if (err instanceof ApiError) {
      const base = errorMessage(err);
      const availableFrom = err.details.available_from;
      return typeof availableFrom === 'string'
        ? `${base} Nouvel essai possible à partir du ${formatDayTime(availableFrom)}.`
        : base;
    }
    return fallback;
  }

  function resetForm() {
    setEditing(false);
    setPassword('');
    setErrors({});
  }

  function cancelPending() {
    setPending(null);
    setCode('');
    setCodeError(undefined);
    setAttemptsLeft(undefined);
    setEditing(false);
  }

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
    if (hasAccount && !password) found.password = 'Indiquez votre mot de passe.';
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setBusy(true);
    try {
      if (hasAccount) {
        const result = await requestPayoutAccountChange({
          wallet,
          phone: toInternational(phone),
          account_name: holder.trim(),
          password,
        });
        if (result.changed) {
          setPending(result);
          setResendIn(result.resend_after_seconds ?? 0);
          setPassword('');
        } else {
          setEditing(false);
          notify('Aucun changement : les informations sont identiques.');
        }
      } else {
        const updated = await savePayoutAccount({
          wallet,
          phone: toInternational(phone),
          account_name: holder.trim(),
        });
        updateMe?.(updated);
        setEditing(false);
        notify('Compte de versement enregistré.');
      }
    } catch (err) {
      setErrors({ form: describeError(err, 'L’enregistrement n’a pas abouti.') });
    } finally {
      setBusy(false);
    }
  }

  async function confirmCode(event: FormEvent) {
    event.preventDefault();
    if (!code.trim()) {
      setCodeError('Saisissez le code reçu par e-mail.');
      return;
    }
    setBusy(true);
    try {
      const updated = await confirmPayoutAccountChange(code.trim());
      updateMe?.(updated);
      setPending(null);
      setCode('');
      setCodeError(undefined);
      setAttemptsLeft(undefined);
      setEditing(false);
      notify('Compte de versement modifié.');
    } catch (err) {
      if (err instanceof ApiError) {
        setCodeError(errorMessage(err));
        setAttemptsLeft(err.details.attempts_left as number | undefined);
        // Trop d'essais ou demande expirée : il faut recommencer au mot de passe.
        if (err.code === 'too_many_attempts' || err.code === 'no_pending_change') {
          setPending(null);
        }
      } else {
        setCodeError('La confirmation n’a pas abouti.');
      }
    } finally {
      setBusy(false);
    }
  }

  async function resendCode() {
    setBusy(true);
    try {
      const result = await resendPayoutAccountChangeCode();
      setPending(result);
      setResendIn(result.resend_after_seconds ?? 60);
      setCodeError(undefined);
      notify('Nouveau code envoyé par e-mail.');
    } catch (err) {
      // DEC-158 (relecture du 08/12, important 13) : un renvoi trop rapide relance le compte
      // à rebours avec le délai donné par le serveur, au lieu d'un message sans suite.
      if (err instanceof ApiError && err.code === 'code_resend_too_soon') {
        const retryAfter = Number(err.details.retry_after_seconds);
        setResendIn(Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : 60);
        setCodeError(errorMessage(err));
      } else {
        notify(describeError(err, 'Le renvoi du code n’a pas abouti.'));
      }
    } finally {
      setBusy(false);
    }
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
            {/* DEC-175 : l'adresse est confirmée avant la connexion, donc toujours ici. */}
            <dd>{me.email || '—'}</dd>
          </div>
          <div>
            <dt>Téléphone WhatsApp</dt>
            <dd>{seller ? formatInternational(seller.phone) : ''}</dd>
          </div>
        </dl>
      </Card>

      <Card>
        <h2 className={styles.subtitle}>Mon abonnement</h2>
        <p className={styles.muted}>
          {suspended
            ? 'Compte suspendu : abonnement et catalogue sont bloqués en attendant la décision de l’équipe.'
            : access.level !== null && access.subscription_state !== 'none'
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
        {!editing && !pending && seller?.payout_set ? (
          <>
            <p className={styles.muted}>
              Versées sur votre compte {WALLET_LABEL[seller.payout_wallet] ?? ''}.
            </p>
            {payoutHold && holdUntil && (
              // DEC-158 : libellé exact de la décision, pas une reformulation.
              <Notice tone="warning" title="Compte en vérification">
                Les versements sont en attente de vérification jusqu’au {formatDayTime(holdUntil)}.
              </Notice>
            )}
            {!suspended && (
              <Button variant="secondary" onClick={() => setEditing(true)}>
                Modifier le compte
              </Button>
            )}
          </>
        ) : pending ? (
          <form className={styles.form} onSubmit={(e) => void confirmCode(e)} noValidate>
            <p className={styles.muted}>Saisissez le code reçu à l’adresse {pending.email_hint}.</p>
            {pending.expires_at && (
              <p className={styles.muted}>Code valable jusqu’à {formatTime(pending.expires_at)}.</p>
            )}
            {codeError && <Notice tone="danger" title={codeError} />}
            {attemptsLeft !== undefined && (
              <p className={styles.muted}>Essais restants : {attemptsLeft}.</p>
            )}
            <TextField
              label="Code reçu par e-mail"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
            <Button type="submit" arrow aria-busy={busy}>
              {busy ? 'Vérification…' : 'Confirmer le code'}
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={resendIn > 0}
              onClick={() => void resendCode()}
            >
              {resendIn > 0 ? `Renvoyer le code (${resendIn} s)` : 'Renvoyer le code'}
            </Button>
            {/* Relecture du 08/12 (important 11) : toujours pouvoir sortir de l'étape du code. */}
            <Button type="button" variant="secondary" onClick={cancelPending}>
              Annuler
            </Button>
          </form>
        ) : (
          <form className={styles.form} onSubmit={(e) => void savePayout(e)} noValidate>
            {!hasAccount && (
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
            {hasAccount && (
              <TextField
                label="Mot de passe"
                type="password"
                autoComplete="current-password"
                hint="Confirmez votre mot de passe pour changer de compte."
                value={password}
                error={errors.password}
                onChange={(e) => setPassword(e.target.value)}
              />
            )}
            <Button type="submit" arrow aria-busy={busy}>
              {busy ? 'Enregistrement…' : hasAccount ? 'Continuer' : 'Enregistrer le compte'}
            </Button>
            {/* Relecture du 08/12 (important 11) : annuler un changement, pas le premier compte
                (rien à quoi revenir dans ce cas). */}
            {hasAccount && (
              <Button type="button" variant="secondary" onClick={resetForm}>
                Annuler
              </Button>
            )}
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
