import { useCallback, useEffect, useState } from 'react';

import { formatDay, formatDayTime, formatShortDay } from '../../shared/lib/date';
import { formatXof } from '../../shared/lib/money';
import { Button, Card } from '../../shared/ui';
import { usePolling } from '../orders/usePolling';
import { fetchCommissionSummary } from '../seller/api';
import type { CommissionSummary } from '../seller/api';
import { useSeller } from '../seller/SellerContext';
import {
  COMMISSION_LABELS,
  fetchMyCommissions,
  fetchMyPayouts,
  PAYOUT_LABELS,
  WALLETS,
} from './api';
import type { Commission, Payout } from './api';
import { ActivityOverview } from './ActivityOverview';
import styles from './Commissions.module.css';
import orders from '../orders/Orders.module.css';

/**
 * SC-17 devenu « Mon activité » (DEC-114) : chiffres clés et graphique en haut, puis
 * mes commissions. Résumé (à recevoir, versé, prochain versement, restant dû),
 * détail par commande (par exemplaire gardé, DEC-45) et historique des versements.
 */
export function MyCommissionsPage() {
  const { me } = useSeller();
  const [summary, setSummary] = useState<CommissionSummary | null>(null);
  const [commissions, setCommissions] = useState<Commission[] | null>(null);
  const [payouts, setPayouts] = useState<Payout[] | null>(null);
  const [failed, setFailed] = useState(false);
  // Filtre de la liste « Par commande » (affichage seulement).
  const [show, setShow] = useState<'all' | 'waiting' | 'paid'>('all');

  const load = useCallback(() => {
    Promise.all([fetchCommissionSummary(), fetchMyCommissions(), fetchMyPayouts()])
      .then(([s, c, p]) => {
        setSummary(s);
        setCommissions(c.results);
        setPayouts(p.results);
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, []);

  useEffect(load, [load]);
  usePolling(load);

  // DEC-158 : versement bloqué 72 h après un changement de compte de versement. Vient du
  // vendeur connecté (`auth/me`), pas du résumé des commissions, qui ne porte pas ce champ
  // (relecture du 08/12, important 5).
  const holdUntil = me.seller?.payout_hold_until;
  const payoutHold = Boolean(holdUntil && new Date(holdUntil) > new Date());

  if (failed && !summary) {
    return (
      <div className={styles.page}>
        <h1 className={styles.title}>Mon activité</h1>
        <div className={styles.state}>
          <p>Impossible de charger vos commissions.</p>
          <Button variant="secondary" onClick={load}>
            Réessayer
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Mon activité</h1>
      <ActivityOverview />
      {!summary ? (
        <p className={styles.muted} role="status">
          Chargement…
        </p>
      ) : (
        <>
          <Card className={styles.money}>
            <span className={styles.eyebrow}>À recevoir</span>
            <p className={styles.big}>{formatXof(summary.due_xof)}</p>
            <dl className={styles.moneyRows}>
              <div>
                <dt>Prochain versement attendu</dt>
                <dd>
                  {summary.next_due_at ? formatDay(summary.next_due_at) : 'Aucun pour le moment'}
                </dd>
              </div>
              <div>
                <dt>Déjà versé</dt>
                <dd>{formatXof(summary.paid_xof)}</dd>
              </div>
              {payoutHold && holdUntil ? (
                <div>
                  <dt>Versement</dt>
                  <dd>
                    Versement possible à partir du {formatDayTime(holdUntil)} (changement de compte
                    récent).
                  </dd>
                </div>
              ) : (
                <div>
                  <dt>Versement</dt>
                  <dd>Sous 24 h ouvrées après l’encaissement.</dd>
                </div>
              )}
              {summary.outstanding_charges_xof > 0 && (
                <div>
                  <dt>Montant restant dû</dt>
                  <dd>{formatXof(summary.outstanding_charges_xof)}</dd>
                </div>
              )}
            </dl>
            {summary.outstanding_charges_xof > 0 && (
              <p className={styles.note}>
                Retenu sur vos prochaines commissions (produits rendus par un client après
                paiement).
              </p>
            )}
          </Card>

          <section className={styles.section} aria-labelledby="per-order">
            <h2 id="per-order" className={styles.sectionTitle}>
              Par commande
            </h2>
            {commissions?.length === 0 && (
              <p className={styles.empty}>
                Pas encore de commission : elle apparaît dès que le client a payé.
              </p>
            )}
            {commissions && commissions.length > 0 && (
              <div className={orders.chips} role="group" aria-label="Filtrer les commissions">
                {(
                  [
                    ['all', 'Toutes'],
                    ['waiting', 'À recevoir'],
                    ['paid', 'Versées'],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={show === value}
                    onClick={() => setShow(value)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
            {commissions &&
              commissions.length > 0 &&
              commissions.every((c) =>
                show === 'all'
                  ? false
                  : show === 'paid'
                    ? c.status !== 'paid'
                    : c.status === 'paid',
              ) && <p className={styles.empty}>Aucune commission dans ce filtre.</p>}
            <ul className={styles.list}>
              {commissions
                ?.filter((c) =>
                  show === 'all'
                    ? true
                    : show === 'paid'
                      ? c.status === 'paid'
                      : c.status !== 'paid',
                )
                .map((c) => (
                  <li key={c.id} className={styles.item}>
                    <div className={styles.itemTop}>
                      <strong>{c.order.customer_name}</strong>
                      <span className={`${styles.pill} ${styles[c.status]}`}>
                        {COMMISSION_LABELS[c.status]}
                      </span>
                    </div>
                    <p className={styles.muted}>
                      {c.order.city} · commande du {formatShortDay(c.order.created_at)}
                    </p>
                    <ul className={styles.lines}>
                      {c.lines.map((l) => (
                        <li key={l.product_name}>
                          <span>
                            {l.quantity_kept} × {l.product_name}
                          </span>
                          <span>{formatXof(l.commission_xof)}</span>
                        </li>
                      ))}
                    </ul>
                    {c.deducted_xof > 0 && (
                      <p className={styles.deduction}>
                        Retenue : {formatXof(c.deducted_xof)} (produits rendus après paiement)
                      </p>
                    )}
                    <div className={styles.itemFoot}>
                      <span>
                        {c.status === 'paid'
                          ? 'Versée'
                          : `Due au plus tard le ${formatDayTime(c.due_at)}`}
                      </span>
                      <strong>{formatXof(c.net_xof)}</strong>
                    </div>
                  </li>
                ))}
            </ul>
          </section>

          <section className={styles.section} aria-labelledby="payouts">
            <h2 id="payouts" className={styles.sectionTitle}>
              Mes versements
            </h2>
            {payouts?.length === 0 && (
              <p className={styles.empty}>Aucun versement pour le moment.</p>
            )}
            <ul className={styles.list}>
              {payouts?.map((p) => (
                <li key={p.id} className={styles.item}>
                  <div className={styles.itemTop}>
                    <strong>{formatXof(p.amount_xof)}</strong>
                    <span className={`${styles.pill} ${styles[p.status]}`}>
                      {PAYOUT_LABELS[p.status]}
                    </span>
                  </div>
                  <p className={styles.muted}>
                    {formatDayTime(p.completed_at ?? p.created_at)} ·{' '}
                    {WALLETS[p.payout_wallet] ?? p.payout_wallet} {p.payout_phone}
                    {/* Numéro déjà masqué par le serveur (DEC-158) : affiché tel quel. */}
                    {p.provider_reference && ` · réf. ${p.provider_reference}`}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
