import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';

import { ApiError } from '../../../shared/api/client';
import { formatXof } from '../../../shared/lib/money';
import { omit } from '../../../shared/lib/omit';
import { Button, Card, ChoiceGroup, Notice, TextField } from '../../../shared/ui';
import { phoneDigits } from '../../auth/phone';
import {
  confirmMobilePayment,
  fetchAdminOrder,
  fetchReceivingAccounts,
  quoteDelivery,
  recordDelivery,
} from '../api';
import type { AdminOrder, DeliveryQuote, ReceivingAccounts } from '../api';
import styles from '../Admin.module.css';
import { useIsStaff } from '../role';
import { ConfirmAction } from '../Confirm';
import { keptList } from '../kept';
import { KeptEditor } from '../KeptEditor';
import { usePageTitle } from '../../../shared/lib/usePageTitle';

type Wallet = 'wave' | 'orange_money';

/**
 * A5 : saisie hors de Dakar, au téléphone pendant l'appel du transporteur (DEC-58, DEC-59).
 * Produits gardés → montant calculé par le serveur (produits gardés + transport en entier,
 * DEC-51) → paiement reçu, montant tapé par l'admin et vérifié par le serveur → message au
 * transporteur. Le colis n'est jamais remis sur la foi de l'écran du client.
 */
export function OutsideDeliveryPage() {
  usePageTitle('Livraison hors Dakar');
  const isStaff = useIsStaff();
  const { orderId = '' } = useParams();
  const [order, setOrder] = useState<AdminOrder | null>(null);
  const [accounts, setAccounts] = useState<ReceivingAccounts | null>(null);
  const [kept, setKept] = useState<Record<string, number>>({});
  const [quote, setQuote] = useState<DeliveryQuote | null>(null);
  const [wallet, setWallet] = useState<Wallet>('wave');
  const [reference, setReference] = useState('');
  const [received, setReceived] = useState('');
  const [errors, setErrors] = useState<{ reference?: string; received?: string }>({});
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [paid, setPaid] = useState(false);

  useEffect(() => {
    fetchAdminOrder(orderId)
      .then((o) => {
        setOrder(o);
        setPaid(o.status === 'paid' || o.status === 'commission_paid');
      })
      .catch(() => setError('Commande introuvable.'));
    fetchReceivingAccounts()
      .then(setAccounts)
      .catch(() => setAccounts(null));
  }, [orderId]);

  // Tant que la livraison n'est pas saisie, le montant suit les produits cochés (calcul serveur).
  useEffect(() => {
    if (!order || order.status !== 'shipping') return;
    let active = true;
    quoteDelivery(order.id, keptList(order.items, kept))
      .then((q) => {
        if (active) setQuote(q);
      })
      .catch(() => {
        if (active) setError('Impossible de calculer le montant. Vérifiez la connexion.');
      });
    return () => {
      active = false;
    };
  }, [order, kept]);

  const back = (
    <Link to="/admin/livraisons/hors-dakar" className={styles.back}>
      ← Hors de Dakar
    </Link>
  );
  const banner = (
    <p className={styles.warning} role="note">
      Ne jamais faire remettre le colis sur la foi de l’écran du client : attendez la confirmation
      ici.
    </p>
  );

  if (!order) {
    return (
      <div className={styles.page}>
        {back}
        {error ? (
          <p className={styles.state}>{error}</p>
        ) : (
          <p className={styles.muted}>Chargement…</p>
        )}
      </div>
    );
  }

  // Montant dû : devis avant la saisie, totaux du serveur (exemplaires gardés) après.
  const due =
    order.status === 'shipping' ? (quote?.to_collect_xof ?? null) : order.totals.to_announce_xof;
  const numbers = [
    accounts?.wave_number && `Wave : ${accounts.wave_number}`,
    accounts?.orange_money_number && `Orange Money : ${accounts.orange_money_number}`,
  ].filter(Boolean) as string[];
  const clientMessage =
    due !== null
      ? `Bonjour ${order.customer.name}, pour recevoir votre colis Access Digital Groupe, merci de payer ${formatXof(due)}` +
        (numbers.length ? ` par ${numbers.join(' ou ')}.` : '.') +
        ' Le colis vous sera remis dès qu’Access Digital Groupe aura reçu le paiement.'
      : '';
  const carrierMessage = `Access Digital Groupe : paiement reçu pour la commande de ${order.customer.name} (${order.delivery.city}). Vous pouvez remettre le colis.`;

  async function confirmPayment() {
    if (!order) return;
    const found: typeof errors = {};
    if (!reference.trim()) found.reference = 'Recopiez la référence de la transaction.';
    const amount = Number(received.replace(/\D/g, ''));
    if (!received.trim() || !Number.isSafeInteger(amount))
      found.received = 'Tapez le montant reçu.';
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    setError(undefined);
    try {
      let current = order;
      if (current.status === 'shipping') {
        if (!quote || quote.nothing_kept) {
          setError('Aucun produit gardé : enregistrez un refus total.');
          return;
        }
        current = await recordDelivery(order.id, {
          outcome: 'delivered',
          kept: keptList(order.items, kept),
        });
        setOrder(current);
      }
      const updated = await confirmMobilePayment(order.id, {
        wallet,
        provider_reference: reference.trim(),
        amount_xof: amount,
      });
      setOrder(updated);
      setPaid(true);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'amount_mismatch') {
        setErrors({
          received: `Ne correspond pas : attendu ${formatXof(Number(err.details.expected_xof))}.`,
        });
      } else {
        setError(
          err instanceof ApiError ? err.message : 'La confirmation n’a pas abouti. Réessayez.',
        );
      }
    } finally {
      setBusy(false);
    }
  }

  if (paid) {
    return (
      <div className={styles.page}>
        {back}
        <Notice tone="success" title={`Paiement confirmé pour ${order.customer.name}`}>
          Le transporteur peut maintenant remettre le colis.
        </Notice>
        <a
          className={styles.amount}
          href={`https://wa.me/?text=${encodeURIComponent(carrierMessage)}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <span>Étape suivante</span>
          <strong>Confirmer au transporteur sur WhatsApp</strong>
        </a>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      {back}
      {banner}
      <h1 className={styles.title}>{order.customer.name}</h1>
      <p className={styles.muted}>
        {order.delivery.city} · {order.carrier.name || 'Transporteur'}
      </p>
      {error && <Notice tone="danger" title={error} />}

      {order.status === 'shipping' && (
        <Card>
          <h2 className={styles.cardTitle}>1. Produits gardés par le client</h2>
          <KeptEditor
            items={order.items}
            kept={kept}
            onChange={(id, q) => setKept((k) => ({ ...k, [id]: q }))}
          />
        </Card>
      )}

      {(order.status === 'shipping' || order.status === 'delivered') && (
        <>
          <div className={styles.amount}>
            <span>Le client doit payer (produits gardés + transport)</span>
            <strong>{due !== null ? formatXof(due) : '…'}</strong>
          </div>

          <Card>
            <h2 className={styles.cardTitle}>2. Le client paie Access Digital Groupe</h2>
            {numbers.length ? (
              numbers.map((n) => (
                <p key={n} className={styles.muted}>
                  {n}
                </p>
              ))
            ) : (
              <p className={styles.late}>
                Numéros de réception non renseignés.{' '}
                <Link className={styles.textLink} to="/admin/reglages">
                  Les régler
                </Link>
              </p>
            )}
            {clientMessage && (
              <a
                className={styles.textLink}
                href={`https://wa.me/${phoneDigits(order.customer.phone).length === 9 ? `221${phoneDigits(order.customer.phone)}` : ''}?text=${encodeURIComponent(clientMessage)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Envoyer les instructions au client sur WhatsApp
              </a>
            )}
          </Card>

          {!isStaff && (
            <Card>
              <h2 className={styles.cardTitle}>
                3. Paiement reçu sur le compte d’Access Digital Groupe
              </h2>
              <ChoiceGroup
                legend="Reçu sur"
                name="wallet"
                value={wallet}
                onChange={setWallet}
                options={[
                  { value: 'wave', label: 'Wave' },
                  { value: 'orange_money', label: 'Orange Money' },
                ]}
              />
              <TextField
                label="Montant reçu (F CFA)"
                inputMode="numeric"
                hint="Tapez le montant de la notification Wave ou Orange Money : la plateforme vérifie l’écart."
                value={received}
                error={errors.received}
                onChange={(e) => {
                  setReceived(e.target.value);
                  setErrors((x) => omit(x, 'received'));
                }}
              />
              <TextField
                label="Référence de la transaction"
                value={reference}
                error={errors.reference}
                onChange={(e) => {
                  setReference(e.target.value);
                  setErrors((x) => omit(x, 'reference'));
                }}
              />
              <Button arrow aria-busy={busy} onClick={() => void confirmPayment()}>
                {busy ? 'Vérification…' : 'Confirmer le paiement reçu'}
              </Button>
            </Card>
          )}
        </>
      )}

      {order.status === 'shipping' && (
        <div className={styles.actions}>
          <ConfirmAction
            label="Refus total"
            variant="secondary"
            question={<p>Le client refuse tout le colis ? Il revient au dépôt.</p>}
            confirmLabel="Enregistrer le refus total"
            onConfirm={async () => {
              setOrder(await recordDelivery(order.id, { outcome: 'refused' }));
            }}
          />
          <ConfirmAction
            label="Client absent ou injoignable"
            variant="secondary"
            question={<p>Enregistrer l’échec de livraison ?</p>}
            confirmLabel="Enregistrer"
            onConfirm={async () => {
              setOrder(await recordDelivery(order.id, { outcome: 'unreachable' }));
            }}
          />
        </div>
      )}
      {['delivery_failed', 'returned'].includes(order.status) && (
        <Notice title={`Livraison enregistrée : ${order.status_label}.`} />
      )}
    </div>
  );
}
