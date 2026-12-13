import { useCallback, useEffect, useId, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router';

import { ApiError } from '../../shared/api/client';
import { formatDate, formatDay } from '../../shared/lib/date';
import { whatsappUrl } from '../../shared/lib/support';
import { Button, Notice } from '../../shared/ui';
import { fetchCatalogSections } from '../catalog/api';
import type { CatalogSection } from '../catalog/api';
import {
  fetchCommissionSummary,
  fetchOrderCounts,
  fetchSuspensionAppeal,
  submitSuspensionAppeal,
} from '../seller/api';
import type { CommissionSummary, SuspensionAppealState } from '../seller/api';
import { renewUrl } from '../seller/contact';
import { onboardingSteps } from './onboardingSteps';
import { Onboarding } from './Onboarding';
import { resendEmailConfirmation } from '../auth/api';
import { useSeller } from '../seller/SellerContext';
import { notify } from '../../shared/ui/notify';
import { Dashboard } from './Dashboard';
import { WelcomeCard } from './WelcomeCard';
import styles from './HomePage.module.css';

/**
 * SC-11 : Accueil vendeur (DEC-114). En haut : bonjour, niveau, échéance et argent à recevoir
 * (DEC-82), alertes, bannière. Puis tous les produits de son niveau, rangés par catégorie,
 * chacun avec son bouton « Commander ». Les chiffres et le graphique sont dans « Activité ».
 */
export function HomePage() {
  const { me, access, refreshAccess } = useSeller();
  const [money, setMoney] = useState<CommissionSummary | null>(null);
  const [awaiting, setAwaiting] = useState(0);
  const [orderTotal, setOrderTotal] = useState<number | null>(null);
  const [sections, setSections] = useState<CatalogSection[] | null>(null);

  const load = useCallback(() => {
    fetchCatalogSections()
      .then(setSections)
      .catch(() => setSections(null)); // le compteur « Produits disponibles » reste vide
    fetchCommissionSummary()
      .then(setMoney)
      .catch(() => setMoney(null)); // le résumé reste lisible sans ce montant
    fetchOrderCounts()
      .then((counts) => {
        setAwaiting(counts.find((o) => o.status === 'awaiting_seller')?.count ?? 0);
        setOrderTotal(counts.reduce((sum, o) => sum + o.count, 0));
      })
      .catch(() => {
        setAwaiting(0);
        setOrderTotal(0); // le guide reste utile sans ce compte
      });
  }, []);

  useEffect(load, [load]);

  const firstName = (me.seller?.full_name ?? '').split(' ')[0] ?? '';

  const productCount = sections?.reduce((sum, s) => sum + s.count, 0) ?? null;

  return (
    <div className={styles.page}>
      {access.show_welcome && (
        <WelcomeCard firstName={firstName} access={access} onClose={() => void refreshAccess?.()} />
      )}
      <Dashboard
        firstName={firstName}
        access={access}
        productCount={productCount}
        dueXof={money?.due_xof ?? null}
        profile={[
          { label: 'Profil', done: me.seller?.email_verified !== false },
          { label: 'Paiements', done: me.seller?.payout_set !== false },
          { label: 'Abonnement', done: access.subscription_state === 'active' },
          { label: 'Sécurité', done: true },
        ]}
      />

      <Onboarding orderTotal={orderTotal} />

      <TodoSection
        awaiting={awaiting}
        // Pendant le chargement, ni guide ni rappels de démarrage : l'écran ne saute pas.
        guided={
          orderTotal === null || onboardingSteps(me, access, orderTotal).some((step) => !step.done)
        }
      />
    </div>
  );
}

/**
 * « À faire » (DEC-115), comme sur les consoles vendeur : les actions qui attendent le vendeur
 * (compte, abonnement, produit manquant), regroupées sous un seul titre.
 */
/**
 * « À faire » : alertes urgentes. Tant que le guide « Bien démarrer » est affiché, il porte
 * déjà l'e-mail, le compte de versement et le premier abonnement : pas de doublon ici.
 */
function TodoSection({ awaiting, guided }: { awaiting: number; guided: boolean }) {
  const { me, access } = useSeller();
  const hasAccount = ['pending_review', 'rejected', 'suspended'].includes(me.seller?.status ?? '');
  const needsEmail = !guided && me.seller?.email_verified === false;
  const needsPayout = !guided && me.seller?.payout_set === false;
  const hasSubscription =
    access.subscription_state === 'expired' ||
    access.subscription_state === 'grace' ||
    (!guided && access.subscription_state === 'none') ||
    access.renewal_reminder === 'today' ||
    access.renewal_reminder === 'soon';
  if (!hasAccount && !hasSubscription && !needsEmail && !needsPayout && awaiting === 0) {
    return null;
  }
  return (
    <section className={styles.todo} aria-labelledby="todo-title">
      <h2 id="todo-title" className={styles.todoTitle}>
        À faire
      </h2>
      <AccountBanner />
      {needsEmail && <EmailBanner />}
      {needsPayout && (
        <Notice tone="warning" title="Ajoutez votre compte Wave ou Orange Money">
          Il faut l’ajouter avant votre premier versement de commissions.{' '}
          <Link to="/app/compte">Ajouter mon compte</Link>
        </Notice>
      )}
      <SubscriptionBanner hideNone={guided} />
      {awaiting > 0 && (
        <Notice tone="danger" title="Un produit manque : votre choix est attendu">
          {awaiting === 1 ? 'Une commande attend' : `${awaiting} commandes attendent`} votre réponse
          : envoyer le reste ou annuler. <Link to="/app/commandes?etape=awaiting_seller">Voir</Link>
        </Notice>
      )}
    </section>
  );
}

/** E-mail pas encore confirmé (DEC-116) : le lien reçu à l'inscription, ou un nouveau. */
function EmailBanner() {
  const { me } = useSeller();
  const [sent, setSent] = useState(false);
  async function resend() {
    await resendEmailConfirmation().catch(() => undefined);
    setSent(true);
    notify('Lien de confirmation renvoyé.');
  }
  return (
    <Notice title="Confirmez votre adresse e-mail">
      Ouvrez le lien envoyé à {me.email || 'votre adresse'}.{' '}
      {sent ? (
        <span>Nouveau lien envoyé.</span>
      ) : (
        <button type="button" className={styles.linkButton} onClick={() => void resend()}>
          Renvoyer le lien
        </button>
      )}
    </Notice>
  );
}

/** Compte en attente (anciens comptes) et suspension (DEC-80). */
function AccountBanner() {
  const { me } = useSeller();
  const status = me.seller?.status;
  const note = me.seller?.review_note;
  if (status === 'pending_review') {
    return (
      <Notice title="Compte en cours de vérification">
        L’équipe Access Digital Groupe vérifie votre compte. Vous pourrez commander dès la
        validation.
      </Notice>
    );
  }
  if (status === 'rejected') {
    return (
      <Notice tone="danger" title="Votre compte n’a pas été validé">
        {note && <span>Motif : {note}.</span>}
        {whatsappUrl() && (
          <a href={whatsappUrl() ?? ''} target="_blank" rel="noopener noreferrer">
            Contactez-nous sur WhatsApp
          </a>
        )}
      </Notice>
    );
  }
  if (status === 'suspended') {
    return <SuspensionBanner note={note} />;
  }
  return null;
}

/**
 * Suspension (DEC-80, étendue par DEC-163) : motif, commissions gelées, lien WhatsApp, et le
 * parcours de contestation (bouton, formulaire, état « en attente »/réponse de l'admin).
 */
function SuspensionBanner({ note }: { note?: string | undefined }) {
  // `null` tant que l'état n'est pas connu : on affiche quand même le bouton « Contester »
  // (optimiste, le serveur reste la seule source de vérité) pour ne jamais bloquer l'écran
  // en attendant cette lecture secondaire.
  const [state, setState] = useState<SuspensionAppealState | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [justSubmitted, setJustSubmitted] = useState<SuspensionAppealState['current']>(null);
  const textId = useId();

  useEffect(() => {
    fetchSuspensionAppeal()
      .then(setState)
      .catch(() => setState(null));
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!text.trim()) {
      setError('Ce texte est obligatoire.');
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      const appeal = await submitSuspensionAppeal(text.trim());
      setJustSubmitted(appeal);
      setShowForm(false);
      setText('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Envoi impossible. Réessayez.');
    } finally {
      setBusy(false);
    }
  }

  const current = justSubmitted ?? state?.current ?? null;
  const canAppeal = state?.can_appeal ?? true;

  return (
    <Notice tone="danger" title="Compte suspendu">
      <p>
        {note
          ? `Votre compte est suspendu. Motif : ${note}. Vos commissions sont gelées.`
          : 'Votre compte est suspendu. Vos commissions sont gelées.'}
      </p>
      {whatsappUrl() && (
        <a href={whatsappUrl() ?? ''} target="_blank" rel="noopener noreferrer">
          WhatsApp
        </a>
      )}
      {justSubmitted ? (
        <p>
          Demande envoyée. Réponse sous 5 jours ouvrés, au plus tard le{' '}
          {formatDate(justSubmitted.respond_by)}.
        </p>
      ) : current?.status === 'pending' ? (
        <p>Contestation en cours, réponse au plus tard le {formatDate(current.respond_by)}.</p>
      ) : (
        <>
          {/* La réponse d'une contestation passée (sur la suspension EN COURS seulement :
              le serveur ne renvoie jamais celle d'une suspension précédente, DEC-163) et le
              bouton pour en soumettre une nouvelle ne s'excluent pas : après « maintenue »
              (H-21), le vendeur garde la réponse sous les yeux en recontestant. */}
          {current?.response && <p>{current.response}</p>}
          {canAppeal &&
            (showForm ? (
              <form onSubmit={(e) => void submit(e)} noValidate>
                <label htmlFor={textId}>Expliquez votre situation</label>
                <textarea
                  id={textId}
                  rows={4}
                  maxLength={1000}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                />
                {error && <p role="alert">{error}</p>}
                <Button type="submit" aria-busy={busy}>
                  {busy ? 'Envoi…' : 'Envoyer'}
                </Button>
              </form>
            ) : (
              <Button variant="secondary" onClick={() => setShowForm(true)}>
                Contester la suspension
              </Button>
            ))}
        </>
      )}
    </Notice>
  );
}

/**
 * Bannières d'abonnement (DEC-70, DEC-71). En attendant le paiement en ligne, « Renouveler »
 * ouvre une conversation WhatsApp avec le support (PROPOSITION — NON VALIDÉE).
 */
function SubscriptionBanner({ hideNone }: { hideNone: boolean }) {
  const { me, access } = useSeller();
  const renew = renewUrl(me, access.level);
  const renewLink = renew && (
    <a href={renew} target="_blank" rel="noopener noreferrer">
      Renouveler
    </a>
  );
  const level = access.level !== null ? `Niveau ${access.level}` : '';
  if (access.subscription_state === 'expired') {
    return (
      <Notice tone="danger" title="Abonnement expiré : commandes bloquées">
        Votre catalogue reste visible. {renewLink}
      </Notice>
    );
  }
  if (access.subscription_state === 'grace' && access.grace_until) {
    return (
      <Notice tone="warning" title="Votre abonnement est arrivé à échéance">
        Vous pouvez encore commander jusqu’au {formatDay(access.grace_until)}. {renewLink}
      </Notice>
    );
  }
  if (access.renewal_reminder === 'today') {
    return (
      <Notice tone="warning" title={`Votre abonnement ${level} se termine aujourd’hui`}>
        {renewLink}
      </Notice>
    );
  }
  if (access.renewal_reminder === 'soon' && access.ends_at) {
    return (
      <Notice
        tone="warning"
        title={`Votre abonnement ${level} se termine le ${formatDay(access.ends_at)}`}
      >
        {renewLink}
      </Notice>
    );
  }
  if (access.subscription_state === 'none' && !hideNone) {
    return (
      <Notice tone="warning" title="Aucun abonnement actif">
        Choisissez un niveau pour voir le catalogue et commander.{' '}
        <Link to="/app/abonnement">Voir les abonnements</Link>
      </Notice>
    );
  }
  return null;
}
