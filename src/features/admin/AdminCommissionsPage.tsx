import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';

import { ApiError } from '../../shared/api/client';
import { formatDayTime } from '../../shared/lib/date';
import { formatXof } from '../../shared/lib/money';
import { Button, Card, Notice } from '../../shared/ui';
import { formatInternational } from '../auth/phone';
import {
  createPayout,
  fetchAdminCommissions,
  fetchPayouts,
  PAYOUT_LABELS,
  payoutFailed,
  payoutSucceeded,
  WALLETS,
} from '../commissions/api';
import type { Commission, Payout } from '../commissions/api';
import styles from './Admin.module.css';
import { ConfirmAction } from './Confirm';
import { holderDiffers } from './sellers/names';
import { usePageTitle } from '../../shared/lib/usePageTitle';

type Tab = 'due' | 'pending' | 'history';

/**
 * SC-38 : commissions à verser, triées par échéance (DEC-63). Versement validé par l'admin,
 * un vendeur à la fois (DEC-62) ; un versement par vendeur et par jour, qui regroupe tout le dû
 * (DEC-101) ; virement manuel depuis le compte Access Digital Groupe avec référence (DEC-102) ; commissions
 * gelées d'un vendeur suspendu (DEC-80).
 */
export function AdminCommissionsPage() {
  usePageTitle('Commissions');
  const [tab, setTab] = useState<Tab>('due');
  const [due, setDue] = useState<Commission[] | null>(null);
  const [payouts, setPayouts] = useState<Payout[] | null>(null);
  const [notice, setNotice] = useState<{ tone: 'success' | 'danger'; text: string }>();
  // Heure de référence pour « en retard », relue à chaque chargement des données.
  const [now, setNow] = useState(() => Date.now());
  // Relecture du 22/12 (P-05) : au-delà de 100 commissions dues ou de 20 versements,
  // « Voir plus » recharge aussi les pages déjà vues (comme la liste des commandes).
  const [duePages, setDuePages] = useState(1);
  const [hasMoreDue, setHasMoreDue] = useState(false);
  const [payoutPages, setPayoutPages] = useState(1);
  const [hasMorePayouts, setHasMorePayouts] = useState(false);

  const load = useCallback((dPages = 1, pPages = 1) => {
    const dWanted = Array.from({ length: dPages }, (_, i) => i + 1);
    const pWanted = Array.from({ length: pPages }, (_, i) => i + 1);
    Promise.all(dWanted.map((page) => fetchAdminCommissions('due', { page })))
      .then((results) => {
        setDue(results.flatMap((r) => r.results));
        setHasMoreDue((results.at(-1)?.next ?? null) !== null);
        setDuePages(dPages);
        setNow(Date.now());
      })
      .catch(() => setDue([]));
    Promise.all(pWanted.map((page) => fetchPayouts('', { page })))
      .then((results) => {
        setPayouts(results.flatMap((r) => r.results));
        setHasMorePayouts((results.at(-1)?.next ?? null) !== null);
        setPayoutPages(pPages);
      })
      .catch(() => setPayouts([]));
  }, []);

  useEffect(() => load(1, 1), [load]);

  function moreDue() {
    load(duePages + 1, payoutPages);
  }
  function morePayouts() {
    load(duePages, payoutPages + 1);
  }

  const bySeller = new Map<string, Commission[]>();
  for (const c of due ?? []) bySeller.set(c.seller.id, [...(bySeller.get(c.seller.id) ?? []), c]);

  async function approve(commissions: Commission[]) {
    try {
      const payout = await createPayout(commissions.map((c) => c.id));
      setNotice({
        tone: 'success',
        text: `Versement de ${formatXof(payout.amount_xof)} validé pour ${payout.seller.full_name}. Faites le virement depuis le compte Access Digital Groupe, puis saisissez sa référence dans « Virements à faire ».`,
      });
      load();
    } catch (err) {
      setNotice({
        tone: 'danger',
        text: err instanceof ApiError ? err.message : 'Le versement n’a pas été validé.',
      });
    }
  }

  async function finish(payout: Payout, ok: boolean, reference?: string) {
    try {
      if (ok) await payoutSucceeded(payout.id, reference ?? '');
      else await payoutFailed(payout.id);
      setNotice({
        tone: 'success',
        text: ok
          ? `Virement de ${formatXof(payout.amount_xof)} à ${payout.seller.full_name} enregistré comme réussi.`
          : `Virement marqué échoué : les commissions de ${payout.seller.full_name} sont de nouveau à verser.`,
      });
      load();
    } catch (err) {
      setNotice({
        tone: 'danger',
        text: err instanceof ApiError ? err.message : 'L’enregistrement n’a pas abouti.',
      });
    }
  }

  const pending = payouts?.filter((p) => p.status === 'pending') ?? [];
  const history = payouts?.filter((p) => p.status !== 'pending') ?? [];

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Commissions</h1>
      <div className={styles.chips} role="group" aria-label="Vue">
        {(
          [
            ['due', `À verser (${due?.length ?? '…'})`],
            ['pending', `Virements à faire (${payouts ? pending.length : '…'})`],
            ['history', 'Historique'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={tab === value}
            onClick={() => setTab(value)}
          >
            {label}
          </button>
        ))}
      </div>
      {notice && <Notice tone={notice.tone} title={notice.text} />}

      {tab === 'due' &&
        (due === null ? (
          <p className={styles.muted}>Chargement…</p>
        ) : due.length === 0 ? (
          <p className={styles.state}>Aucune commission à verser.</p>
        ) : (
          [...bySeller.values()].map((commissions) => {
            const seller = commissions[0]!.seller;
            // DEC-158 : versement bloqué 72 h après un changement de compte de versement.
            const payoutHold = Boolean(
              seller.payout.hold_until && new Date(seller.payout.hold_until) > new Date(),
            );
            return (
              <Card key={seller.id}>
                <div className={styles.head}>
                  <h2 className={styles.cardTitle}>
                    <Link className={styles.textLink} to={`/admin/vendeurs/${seller.id}`}>
                      {seller.full_name}
                    </Link>
                  </h2>
                  {seller.frozen && (
                    <span className={`${styles.pill} ${styles.bad}`}>
                      Gelées : vendeur suspendu
                    </span>
                  )}
                  {!seller.frozen && payoutHold && (
                    <span className={`${styles.pill} ${styles.bad}`}>
                      Compte modifié il y a moins de 72 h
                    </span>
                  )}
                  {!seller.frozen && !payoutHold && seller.paid_today && (
                    <span className={styles.pill}>Déjà versé aujourd’hui</span>
                  )}
                </div>
                <p className={styles.muted}>
                  Vers {WALLETS[seller.payout.wallet] ?? '—'}{' '}
                  {seller.payout.phone ? formatInternational(seller.payout.phone) : ''} · titulaire{' '}
                  <strong>{seller.payout.account_name || '—'}</strong>
                </p>
                {holderDiffers(seller.full_name, seller.payout.account_name) && (
                  <p className={styles.late}>
                    Le titulaire du compte n’a pas le nom du vendeur : vérifiez avant le virement.
                  </p>
                )}
                <ul className={styles.rows}>
                  {commissions.map((c) => {
                    const late = new Date(c.due_at).getTime() < now;
                    return (
                      <li key={c.id} className={styles.row}>
                        <span className={styles.rowTop}>
                          <span>
                            {c.order.customer_name} · {c.order.city}
                          </span>
                          <strong>{formatXof(c.net_xof)}</strong>
                        </span>
                        <span className={late ? styles.late : styles.rowMeta}>
                          {late ? 'En retard : ' : 'Due au plus tard le '}
                          {formatDayTime(c.due_at)}
                          {c.deducted_xof > 0 && ` · retenue ${formatXof(c.deducted_xof)}`}
                        </span>
                      </li>
                    );
                  })}
                </ul>
                {!seller.frozen && !payoutHold && seller.paid_today && (
                  <p className={styles.muted}>
                    Un versement par jour et par vendeur : ces commissions partiront demain.
                  </p>
                )}
                {!seller.frozen && !seller.paid_today && (
                  <ConfirmAction
                    label={`Valider le versement du jour (${commissions.length} commission${commissions.length > 1 ? 's' : ''})`}
                    question={
                      <p>
                        Valider le versement du jour pour {seller.full_name} ? Il regroupe toutes
                        ses commissions dues ; le montant total est calculé par la plateforme. Vous
                        ferez ensuite le virement depuis le compte Access Digital Groupe vers{' '}
                        {WALLETS[seller.payout.wallet] ?? '—'}{' '}
                        {seller.payout.phone ? formatInternational(seller.payout.phone) : ''}.
                      </p>
                    }
                    confirmLabel="Oui, valider"
                    onConfirm={() => approve(commissions)}
                    disabled={payoutHold}
                    disabledReason={
                      payoutHold
                        ? `Compte modifié il y a moins de 72 h : versement possible à partir du ${formatDayTime(seller.payout.hold_until!)}.`
                        : undefined
                    }
                  />
                )}
              </Card>
            );
          })
        ))}
      {tab === 'due' && hasMoreDue && (
        <Button variant="secondary" onClick={moreDue}>
          Voir plus
        </Button>
      )}

      {tab === 'pending' &&
        (pending.length === 0 ? (
          <p className={styles.state}>Aucun virement à faire.</p>
        ) : (
          pending.map((p) => (
            <Card key={p.id}>
              <div className={styles.head}>
                <h2 className={styles.cardTitle}>{formatXof(p.amount_xof)}</h2>
                <span className={`${styles.pill} ${styles.wait}`}>{PAYOUT_LABELS[p.status]}</span>
              </div>
              <p className={styles.muted}>
                {p.seller.full_name} · {p.commissions_count} commission
                {p.commissions_count > 1 ? 's' : ''}
              </p>
              <p>
                Vers{' '}
                <strong>
                  {WALLETS[p.payout_wallet] ?? p.payout_wallet}{' '}
                  {formatInternational(p.payout_phone)}
                </strong>
                , titulaire <strong>{p.seller.account_name || '—'}</strong>
              </p>
              {holderDiffers(p.seller.full_name, p.seller.account_name) && (
                <p className={styles.late}>
                  Le titulaire du compte n’a pas le nom du vendeur : vérifiez avant le virement.
                </p>
              )}
              {p.account_changed_after_approval && (
                <p className={styles.late}>
                  Le compte de versement a changé depuis la validation de ce versement : vérifiez
                  les coordonnées ci-dessus avant le virement.
                </p>
              )}
              <ConfirmAction
                label="Virement réussi"
                question={<p>Le virement de {formatXof(p.amount_xof)} est-il bien arrivé ?</p>}
                reasonLabel="Référence du virement"
                reasonError="Recopiez la référence du virement."
                confirmLabel="Enregistrer comme réussi"
                onConfirm={(reference) => finish(p, true, reference)}
              />
              <ConfirmAction
                label="Virement échoué"
                variant="secondary"
                question={
                  <p>Marquer ce virement comme échoué ? Les commissions redeviennent à verser.</p>
                }
                confirmLabel="Oui, échoué"
                onConfirm={() => finish(p, false)}
              />
            </Card>
          ))
        ))}
      {tab === 'pending' && hasMorePayouts && (
        <Button variant="secondary" onClick={morePayouts}>
          Voir plus
        </Button>
      )}

      {tab === 'history' &&
        (history.length === 0 ? (
          <p className={styles.state}>Aucun versement terminé.</p>
        ) : (
          <ul className={styles.rows}>
            {history.map((p) => (
              <li key={p.id} className={styles.row}>
                <span className={styles.rowTop}>
                  <strong>{formatXof(p.amount_xof)}</strong>
                  <span
                    className={`${styles.pill} ${p.status === 'succeeded' ? styles.good : styles.bad}`}
                  >
                    {PAYOUT_LABELS[p.status]}
                  </span>
                </span>
                <span className={styles.rowMeta}>
                  {p.seller.full_name} · {formatDayTime(p.completed_at ?? p.created_at)}
                  {p.provider_reference && ` · réf. ${p.provider_reference}`}
                </span>
              </li>
            ))}
          </ul>
        ))}
      {tab === 'history' && hasMorePayouts && (
        <Button variant="secondary" onClick={morePayouts}>
          Voir plus
        </Button>
      )}
    </div>
  );
}
