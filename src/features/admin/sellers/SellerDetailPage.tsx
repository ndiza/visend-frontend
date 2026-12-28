import { useCallback, useEffect, useId, useState } from 'react';
import { Link, useParams } from 'react-router';

import { ApiError } from '../../../shared/api/client';
import { formatDate, formatDayTime } from '../../../shared/lib/date';
import { Button, Card, Notice, Spinner } from '../../../shared/ui';
import { formatInternational } from '../../auth/phone';
import { answerAppeal, fetchSeller, fetchSellerJournal, idDocumentUrl, sellerAction } from '../api';
import type { AdminSellerDetail, JournalEntry } from '../api';
import styles from '../Admin.module.css';
import { holderDiffers } from './names';
import { ConfirmAction } from '../Confirm';
import { Journal } from '../Journal';
import { SellerStatusPill, SubscriptionStatePill } from './SellerStatusPill';
import { SubscriptionCard } from './SubscriptionCard';
import { usePageTitle } from '../../../shared/lib/usePageTitle';

const WALLETS: Record<string, string> = { wave: 'Wave', orange_money: 'Orange Money' };
/**
 * A2 : détail d'un vendeur (DEC-75). La CNI s'affiche ici seulement ; chaque affichage est
 * enregistré. Le nom du titulaire du compte est placé à côté du nom déclaré pour comparer.
 */
export function SellerDetailPage() {
  usePageTitle('Fiche vendeur');
  const { sellerId = '' } = useParams();
  const [seller, setSeller] = useState<AdminSellerDetail | null>(null);
  const [journal, setJournal] = useState<JournalEntry[] | null>(null);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState<string>();
  const [showCni, setShowCni] = useState(false);

  const load = useCallback(() => {
    fetchSeller(sellerId)
      .then(setSeller)
      .catch((err: unknown) => {
        if (err instanceof ApiError && err.status === 404) setMissing(true);
      });
    fetchSellerJournal(sellerId)
      .then(setJournal)
      .catch(() => setJournal([]));
  }, [sellerId]);

  useEffect(load, [load]);

  async function act(action: 'approve' | 'reject' | 'suspend' | 'reactivate', reason?: string) {
    setError(undefined);
    try {
      setSeller(await sellerAction(sellerId, action, reason));
      fetchSellerJournal(sellerId)
        .then(setJournal)
        .catch(() => undefined);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'L’action n’a pas abouti. Réessayez.');
    }
  }

  const back = (
    <Link to="/admin/vendeurs" className={styles.back}>
      ← Vendeurs
    </Link>
  );
  if (missing) {
    return (
      <div className={styles.page}>
        {back}
        <p className={styles.state}>Vendeur introuvable.</p>
      </div>
    );
  }
  if (!seller) {
    return (
      <div className={styles.page}>
        {back}
        <Spinner />
      </div>
    );
  }

  const holder = seller.payout.account_name;
  const namesDiffer = holderDiffers(seller.full_name, holder);
  // DEC-158 : blocage de 72 h après un changement de compte de versement.
  const payoutHoldUntil = seller.payout.hold_until;
  const payoutOnHold = Boolean(payoutHoldUntil && new Date(payoutHoldUntil) > new Date());

  return (
    <div className={styles.page}>
      {back}
      <div className={styles.head}>
        <h1 className={styles.title}>{seller.full_name}</h1>
        <span className={styles.pills}>
          <SellerStatusPill status={seller.status} />
          <SubscriptionStatePill state={seller.subscription.state} />
        </span>
      </div>
      {error && <Notice tone="danger" title={error} />}
      {seller.review_note && seller.status !== 'approved' && (
        <Notice tone="warning" title="Motif communiqué au vendeur">
          {seller.review_note}
        </Notice>
      )}

      <div className={styles.detail}>
        <div className={styles.column}>
          {/* DEC-116 : plus de pièce d'identité à l'inscription ; carte gardée pour les anciens comptes. */}
          {seller.documents_submitted && (
            <Card>
              <h2 className={styles.cardTitle}>Pièce d’identité</h2>
              {showCni ? (
                <>
                  <img
                    className={styles.cni}
                    src={idDocumentUrl(seller.id)}
                    alt={`CNI de ${seller.full_name}`}
                  />
                  <p className={styles.muted}>Consultation enregistrée dans l’historique.</p>
                </>
              ) : (
                <ConfirmAction
                  label="Afficher la CNI"
                  variant="secondary"
                  question={<p>Chaque consultation de la CNI est enregistrée avec votre nom.</p>}
                  confirmLabel="Afficher"
                  onConfirm={async () => {
                    setShowCni(true);
                    await Promise.resolve();
                    setTimeout(() => {
                      void fetchSellerJournal(sellerId)
                        .then(setJournal)
                        .catch(() => undefined);
                    }, 800);
                  }}
                />
              )}
            </Card>
          )}

          <Card>
            <h2 className={styles.cardTitle}>Compte de versement</h2>
            <div className={styles.compare}>
              <div>
                <small>Nom du vendeur</small>
                <strong>{seller.full_name}</strong>
              </div>
              <div className={namesDiffer ? styles.mismatch : undefined}>
                <small>Titulaire du compte</small>
                <strong>{holder || '—'}</strong>
              </div>
            </div>
            {namesDiffer && (
              <p className={styles.late}>
                Les deux noms diffèrent : le compte doit être au nom du vendeur.
              </p>
            )}
            <dl className={styles.facts}>
              <div>
                <dt>Service</dt>
                <dd>{WALLETS[seller.payout.wallet] ?? '—'}</dd>
              </div>
              <div>
                <dt>Numéro du compte</dt>
                <dd>{seller.payout.phone ? formatInternational(seller.payout.phone) : '—'}</dd>
              </div>
            </dl>
            {payoutOnHold && payoutHoldUntil && (
              <Notice tone="warning" title="Compte modifié il y a moins de 72 h">
                {seller.payout.changed_at && (
                  <>Compte modifié le {formatDayTime(seller.payout.changed_at)}. </>
                )}
                Les versements sont en attente de vérification jusqu’au{' '}
                {formatDayTime(payoutHoldUntil)}.
              </Notice>
            )}
          </Card>
        </div>

        <div className={styles.column}>
          <Card>
            <dl className={styles.facts}>
              <div>
                <dt>E-mail</dt>
                <dd>
                  {seller.email} {seller.email_verified ? '· confirmé' : '· non confirmé'}
                </dd>
              </div>
              <div>
                <dt>Téléphone WhatsApp</dt>
                <dd>{formatInternational(seller.phone)}</dd>
              </div>
              <div>
                <dt>Inscription</dt>
                <dd>{formatDate(seller.created_at)}</dd>
              </div>
              <div>
                <dt>Abonnement</dt>
                <dd>
                  {seller.subscription.level !== null
                    ? `Niveau ${seller.subscription.level}`
                    : 'Aucun'}
                </dd>
              </div>
            </dl>
          </Card>

          <div className={styles.actions}>
            {seller.status === 'pending_review' && (
              <>
                <ConfirmAction
                  label="Valider le vendeur"
                  question={<p>Valider {seller.full_name} ? Il pourra commander.</p>}
                  confirmLabel="Oui, valider"
                  onConfirm={() => act('approve')}
                />
                <ConfirmAction
                  label="Refuser la demande"
                  variant="secondary"
                  question={
                    <p>Refuser la demande ? Le vendeur verra le motif et pourra corriger.</p>
                  }
                  reasonLabel="Motif du refus"
                  confirmLabel="Refuser"
                  onConfirm={(reason) => act('reject', reason)}
                />
              </>
            )}
            {seller.status === 'approved' && (
              <ConfirmAction
                label="Suspendre le vendeur"
                variant="secondary"
                question={
                  <p>
                    Suspendre {seller.full_name} ? Il perd l’accès au catalogue et aux commandes ;
                    ses commissions en attente sont gelées.
                  </p>
                }
                reasonLabel="Motif de la suspension"
                confirmLabel="Suspendre"
                onConfirm={(reason) => act('suspend', reason)}
              />
            )}
            {seller.status === 'suspended' && (
              <ConfirmAction
                label="Réactiver le vendeur"
                question={<p>Réactiver {seller.full_name} ?</p>}
                confirmLabel="Oui, réactiver"
                onConfirm={() => act('reactivate')}
              />
            )}
          </div>

          <SubscriptionCard
            sellerId={seller.id}
            sellerName={seller.full_name}
            onChange={() => {
              void fetchSeller(sellerId).then(setSeller);
              void fetchSellerJournal(sellerId).then(setJournal);
            }}
          />
          {seller.appeal && <AppealCard seller={seller} onAnswered={setSeller} />}
          <Journal entries={journal} />
        </div>
      </div>
    </div>
  );
}

/**
 * DEC-163 : contestation de la suspension, date limite (5 jours, DEC-174), et réponse de
 * l'admin (« Suspension levée »/« Suspension maintenue »), réservée à l'admin. Ce bloc n'est
 * jamais affiché à l'employé (le serveur n'envoie pas `appeal` pour son rôle, A-10).
 */
function AppealCard({
  seller,
  onAnswered,
}: {
  seller: AdminSellerDetail;
  onAnswered: (seller: AdminSellerDetail) => void;
}) {
  const appeal = seller.appeal;
  const [response, setResponse] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const responseId = useId();
  if (!appeal) return null;

  async function answer(decision: 'lifted' | 'upheld') {
    if (!response.trim()) {
      setError('Écrivez une réponse au vendeur.');
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      onAnswered(await answerAppeal(seller.id, decision, response.trim()));
      setResponse('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Envoi impossible. Réessayez.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <h2 className={styles.cardTitle}>Contestation de la suspension</h2>
      <p>{appeal.text}</p>
      <p>
        Réponse au plus tard le {formatDate(appeal.respond_by)}
        {appeal.overdue && <strong> · en retard</strong>}
      </p>
      {appeal.status !== 'pending' ? (
        <p className={styles.muted}>
          {appeal.status === 'lifted' ? 'Suspension levée' : 'Suspension maintenue'} :{' '}
          {appeal.response}
        </p>
      ) : (
        <div>
          <label htmlFor={responseId}>Votre réponse</label>
          <textarea
            id={responseId}
            rows={3}
            maxLength={1000}
            value={response}
            onChange={(e) => setResponse(e.target.value)}
          />
          {error && (
            <p className={styles.late} role="alert">
              {error}
            </p>
          )}
          <Button variant="secondary" disabled={busy} onClick={() => void answer('lifted')}>
            Suspension levée
          </Button>
          <Button variant="secondary" disabled={busy} onClick={() => void answer('upheld')}>
            Suspension maintenue
          </Button>
        </div>
      )}
    </Card>
  );
}
