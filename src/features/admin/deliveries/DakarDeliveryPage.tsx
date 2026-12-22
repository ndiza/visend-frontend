import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';

import { ApiError } from '../../../shared/api/client';
import { formatXof } from '../../../shared/lib/money';
import { Button, Card, Notice, TextField } from '../../../shared/ui';
import { fetchAdminOrder, quoteDelivery, recordDelivery } from '../api';
import type { AdminOrder, DeliveryQuote } from '../api';
import styles from '../Admin.module.css';
import { keptList } from '../kept';
import { KeptEditor } from '../KeptEditor';
import { usePageTitle } from '../../../shared/lib/usePageTitle';

type Outcome = 'delivered' | 'refused' | 'unreachable';

/**
 * A4 : saisie du résultat d'une livraison dans Dakar (DEC-43, DEC-50). Le montant attendu est
 * calculé par le serveur ; il refuse tout montant différent.
 */
export function DakarDeliveryPage() {
  usePageTitle('Livraison Dakar');
  const { orderId = '' } = useParams();
  const navigate = useNavigate();
  const [order, setOrder] = useState<AdminOrder | null>(null);
  const [outcome, setOutcome] = useState<Outcome>('delivered');
  const [kept, setKept] = useState<Record<string, number>>({});
  const [quote, setQuote] = useState<DeliveryQuote | null>(null);
  const [collected, setCollected] = useState('');
  const [collectedError, setCollectedError] = useState<string>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchAdminOrder(orderId)
      .then(setOrder)
      .catch(() => setError('Commande introuvable.'));
  }, [orderId]);

  useEffect(() => {
    if (!order || outcome !== 'delivered') return;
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
  }, [order, kept, outcome]);

  async function save() {
    if (!order) return;
    setBusy(true);
    setError(undefined);
    try {
      if (outcome === 'delivered') {
        if (!quote || quote.nothing_kept) {
          setError('Aucun produit gardé : choisissez « Refus total ».');
          return;
        }
        // L'admin tape la somme annoncée par le livreur ; le serveur la compare au montant attendu.
        const amount = Number(collected.replace(/\D/g, ''));
        if (!collected.trim() || !Number.isSafeInteger(amount)) {
          setCollectedError('Tapez la somme rapportée par le livreur.');
          return;
        }
        await recordDelivery(order.id, {
          outcome,
          kept: keptList(order.items, kept),
          amount_collected_xof: amount,
        });
      } else {
        await recordDelivery(order.id, { outcome });
      }
      void navigate('/admin/livraisons');
    } catch (err) {
      if (err instanceof ApiError && err.code === 'amount_mismatch') {
        setCollectedError(
          `Ne correspond pas : attendu ${formatXof(Number(err.details.expected_xof))}. Recomptez avec le livreur.`,
        );
      } else {
        setError(err instanceof ApiError ? err.message : 'La saisie n’a pas abouti. Réessayez.');
      }
    } finally {
      setBusy(false);
    }
  }

  const back = (
    <Link to="/admin/livraisons" className={styles.back}>
      ← Livraisons
    </Link>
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
  if (order.status !== 'shipping') {
    return (
      <div className={styles.page}>
        {back}
        <Notice title={`Livraison déjà saisie : ${order.status_label}.`} />
        <Link className={styles.textLink} to={`/admin/commandes/${order.id}`}>
          Voir la commande →
        </Link>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      {back}
      <h1 className={styles.title}>{order.customer.name}</h1>
      <p className={styles.muted}>
        {order.customer.address} · {order.carrier.name || 'Livreur'}
      </p>
      {error && <Notice tone="danger" title={error} />}

      <div className={styles.outcomes} role="group" aria-label="Résultat de la livraison">
        {(
          [
            ['delivered', 'Livrée'],
            ['refused', 'Refus total'],
            ['unreachable', 'Client absent'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={outcome === value}
            onClick={() => setOutcome(value)}
          >
            {label}
          </button>
        ))}
      </div>

      {outcome === 'delivered' ? (
        <>
          <Card>
            <h2 className={styles.cardTitle}>Produits gardés par le client</h2>
            <KeptEditor
              items={order.items}
              kept={kept}
              onChange={(id, q) => setKept((k) => ({ ...k, [id]: q }))}
            />
          </Card>
          <div className={styles.amount}>
            <span>Espèces que le livreur doit rapporter</span>
            <strong>{quote ? formatXof(quote.to_collect_xof) : '…'}</strong>
            {quote && <span>Commission du vendeur : {formatXof(quote.commission_xof)}</span>}
          </div>
          <TextField
            label="Somme rapportée par le livreur (F CFA)"
            inputMode="numeric"
            hint="Tapez ce que le livreur vous a annoncé : la plateforme vérifie qu’il n’y a pas d’écart."
            value={collected}
            error={collectedError}
            onChange={(e) => {
              setCollected(e.target.value);
              setCollectedError(undefined);
            }}
          />
          <Button arrow aria-busy={busy} onClick={() => void save()}>
            {busy ? 'Enregistrement…' : 'Enregistrer la livraison'}
          </Button>
        </>
      ) : (
        <Button arrow aria-busy={busy} onClick={() => void save()}>
          {busy
            ? 'Enregistrement…'
            : outcome === 'refused'
              ? 'Enregistrer le refus total'
              : 'Enregistrer l’absence'}
        </Button>
      )}
    </div>
  );
}
