import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router';

import { ApiError } from '../../shared/api/client';
import { formatDayTime } from '../../shared/lib/date';
import { formatXof } from '../../shared/lib/money';
import { Button, Card, Notice } from '../../shared/ui';
import { formatInternational } from '../auth/phone';
import { cancelOrder, chooseAfterMissing, fetchOrder } from './api';
import { DisputeCard } from './DisputeCard';
import type { SellerOrderDetail } from './api';
import styles from './Orders.module.css';
import { partialMention } from './orderText';
import { StatusBadge } from './status';
import { usePolling } from './usePolling';
import { usePageTitle } from '../../shared/lib/usePageTitle';
import { useSeller } from '../seller/SellerContext';

type State =
  | { kind: 'loading' }
  | { kind: 'ready'; order: SellerOrderDetail }
  | { kind: 'missing' }
  | { kind: 'failed' };

/**
 * SC-16 : détail d'une commande. Produits commandés et gardés, client, historique daté,
 * commission et son échéance (DEC-63), annulation avec confirmation (DEC-65).
 */
export function OrderDetailPage() {
  usePageTitle('Commande');
  const { me } = useSeller();
  const suspended = me.seller?.status === 'suspended';
  const { orderId = '' } = useParams();
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [confirming, setConfirming] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string>();
  const [choice, setChoice] = useState<'send_rest' | 'cancel' | null>(null);
  const [choosing, setChoosing] = useState(false);

  const load = useCallback(() => {
    fetchOrder(orderId)
      .then((order) => setState({ kind: 'ready', order }))
      .catch((err: unknown) => {
        setState((current) =>
          current.kind === 'ready'
            ? current // rafraîchissement raté : on garde l'affichage
            : { kind: err instanceof ApiError && err.status === 404 ? 'missing' : 'failed' },
        );
      });
  }, [orderId]);

  useEffect(load, [load]);
  usePolling(load);

  async function onCancel() {
    setCancelling(true);
    setError(undefined);
    try {
      const order = await cancelOrder(orderId);
      setState({ kind: 'ready', order });
      setConfirming(false);
    } catch (err) {
      setError(
        err instanceof ApiError && err.code === 'cancellation_not_allowed'
          ? 'La commande est déjà en préparation : seul Access Digital Groupe peut encore l’annuler.'
          : 'L’annulation n’a pas abouti. Réessayez.',
      );
      setConfirming(false);
      load();
    } finally {
      setCancelling(false);
    }
  }

  async function onChoose() {
    if (!choice) return;
    setChoosing(true);
    setError(undefined);
    try {
      const order = await chooseAfterMissing(orderId, choice);
      setState({ kind: 'ready', order });
    } catch (err) {
      setError(
        err instanceof ApiError && err.code === 'nothing_left'
          ? 'Tous les produits manquent : la commande ne peut qu’être annulée.'
          : 'Votre choix n’a pas été enregistré. Réessayez.',
      );
      load();
    } finally {
      setChoice(null);
      setChoosing(false);
    }
  }

  if (state.kind !== 'ready') {
    return (
      <div className={styles.page}>
        {state.kind === 'loading' ? (
          <p className={styles.muted} role="status">
            Chargement…
          </p>
        ) : state.kind === 'missing' ? (
          <div className={styles.state}>
            <p>Cette commande est introuvable.</p>
          </div>
        ) : (
          <div className={styles.state}>
            <p>Impossible de charger cette commande.</p>
            <Button
              variant="secondary"
              onClick={() => {
                setState({ kind: 'loading' });
                load();
              }}
            >
              Réessayer
            </Button>
          </div>
        )}
      </div>
    );
  }

  const { order } = state;
  const partial = partialMention(order.items);
  const recorded = order.items.every((i) => i.quantity_kept !== null);
  const waitingMoney = order.status === 'delivered' && order.commission === null;

  return (
    <div className={styles.page}>
      <header className={styles.detailHead}>
        <StatusBadge status={order.status} label={order.status_label} />
        <h1 className={styles.title}>{order.customer.name}</h1>
        <p className={styles.muted}>
          {order.code} · {order.delivery.city} · commandée le {formatDayTime(order.created_at)}
        </p>
        {order.client_confirmed_at && (
          <p className={styles.muted}>
            Client confirmé par téléphone le {formatDayTime(order.client_confirmed_at)}
          </p>
        )}
        {partial && <p className={styles.partial}>{partial}</p>}
      </header>

      {error && <Notice tone="danger" title={error} />}

      {order.missing_choice_expected && (
        <Card className={styles.confirm}>
          <h2 className={styles.cardTitle}>Un produit manque</h2>
          <p>
            Access Digital Groupe n’a pas trouvé{' '}
            {order.items
              .filter((i) => i.quantity_missing > 0)
              .map((i) => `${i.quantity_missing} × ${i.product_name}`)
              .join(', ')}
            . Ces produits ne seront ni livrés ni facturés au client. Prévenez votre client, puis
            choisissez :
          </p>
          {choice === null ? (
            <>
              <Button onClick={() => setChoice('send_rest')}>Envoyer le reste</Button>
              <Button variant="secondary" onClick={() => setChoice('cancel')}>
                Annuler toute la commande
              </Button>
            </>
          ) : (
            <>
              <p>
                <strong>
                  {choice === 'send_rest'
                    ? 'Envoyer le reste de la commande ?'
                    : 'Annuler toute la commande ? Cette action est définitive.'}
                </strong>
              </p>
              <Button aria-busy={choosing} onClick={() => void onChoose()}>
                {choice === 'send_rest' ? 'Oui, envoyer le reste' : 'Oui, tout annuler'}
              </Button>
              <Button variant="secondary" onClick={() => setChoice(null)}>
                Revenir
              </Button>
            </>
          )}
        </Card>
      )}

      {order.commission ? (
        <Card className={styles.moneyCard}>
          <span className={styles.eyebrow}>Votre commission · {order.commission.status_label}</span>
          <p className={styles.big}>{formatXof(order.commission.net_xof)}</p>
          {order.commission.deducted_xof > 0 && (
            <p className={styles.moneyNote}>
              {formatXof(order.commission.amount_xof)} moins{' '}
              {formatXof(order.commission.deducted_xof)} retenus (colis refusés hors de Dakar).
            </p>
          )}
          {order.commission.status !== 'paid' &&
            (suspended ? (
              <p className={styles.moneyNote}>Gelée pendant la suspension de votre compte.</p>
            ) : (
              <p className={styles.moneyNote}>
                Versement attendu au plus tard le {formatDayTime(order.commission.due_at)}.
              </p>
            ))}
        </Card>
      ) : waitingMoney ? (
        <Notice title="Livrée : en attente de l’encaissement">
          {order.delivery.is_dakar
            ? 'Votre commission sera calculée dès que le livreur aura remis les espèces à Access Digital Groupe.'
            : 'Votre commission sera calculée dès qu’Access Digital Groupe aura reçu le paiement du client.'}
        </Notice>
      ) : ['confirmed', 'preparing'].includes(order.status) ? (
        <Notice title="Bon à savoir">
          Si un produit manque au moment de préparer le colis, Access Digital Groupe vous prévient
          ici : vous choisissez alors d’envoyer le reste ou d’annuler la commande.
        </Notice>
      ) : null}

      <Card>
        <h2 className={styles.cardTitle}>Produits</h2>
        <ul className={styles.detailItems}>
          {order.items.map((item) => (
            <li key={item.product_id}>
              <span>
                {item.quantity} × {item.product_name}
                {item.quantity_missing > 0 && (
                  <small className={styles.kept}>{item.quantity_missing} manquant</small>
                )}
                {recorded && (
                  <small className={styles.kept}>
                    {item.quantity_kept === item.quantity - item.quantity_missing
                      ? 'gardé'
                      : item.quantity_kept === 0
                        ? 'refusé'
                        : `${item.quantity_kept ?? 0} gardé${(item.quantity_kept ?? 0) > 1 ? 's' : ''} sur ${item.quantity - item.quantity_missing}`}
                  </small>
                )}
              </span>
              <span className={styles.unit}>{formatXof(item.unit_price_xof)} l’unité</span>
            </li>
          ))}
        </ul>
        <dl className={styles.totals}>
          <div>
            <dt>Livraison</dt>
            <dd>{formatXof(order.totals.transport_xof)}</dd>
          </div>
          {/* Relecture du 22/12 (B7) : une commande annulée n'est ni encaissée ni commissionnée. */}
          {order.status !== 'cancelled' && (
            <>
              <div>
                <dt>À encaisser auprès du client</dt>
                <dd>{formatXof(order.totals.to_announce_xof)}</dd>
              </div>
              <div>
                <dt>Commission attendue</dt>
                <dd className={styles.commission}>
                  {formatXof(order.totals.expected_commission_xof)}
                </dd>
              </div>
            </>
          )}
        </dl>
      </Card>

      <Card>
        <h2 className={styles.cardTitle}>Client</h2>
        <dl className={styles.info}>
          <div>
            <dt>Téléphone</dt>
            <dd>
              {formatInternational(order.customer.phone)}
              {order.customer.phone_2 && ` · ${formatInternational(order.customer.phone_2)}`}
            </dd>
          </div>
          <div>
            <dt>Adresse</dt>
            <dd>
              {order.customer.address}, {order.delivery.city}
            </dd>
          </div>
          {order.customer.landmark && (
            <div>
              <dt>Point de repère</dt>
              <dd>{order.customer.landmark}</dd>
            </div>
          )}
          {order.customer.preferred_delivery_slot && (
            <div>
              <dt>Créneau souhaité</dt>
              <dd>{order.customer.preferred_delivery_slot}</dd>
            </div>
          )}
          {order.customer.comment && (
            <div>
              <dt>Commentaire</dt>
              <dd>{order.customer.comment}</dd>
            </div>
          )}
        </dl>
      </Card>

      <Card>
        <h2 className={styles.cardTitle}>Historique</h2>
        <ol className={styles.timeline}>
          {order.history.map((event) => (
            <li key={`${event.to}-${event.at}`}>
              <strong>{event.label}</strong>
              <span className={styles.muted}>{formatDayTime(event.at)}</span>
            </li>
          ))}
        </ol>
      </Card>

      <DisputeCard orderId={order.id} />

      {order.can_cancel &&
        (confirming ? (
          <Card className={styles.confirm}>
            <p>
              <strong>Annuler cette commande ?</strong> Les produits redeviennent disponibles. Cette
              action est définitive.
            </p>
            <Button aria-busy={cancelling} onClick={() => void onCancel()}>
              {cancelling ? 'Annulation…' : 'Oui, annuler la commande'}
            </Button>
            <Button variant="secondary" onClick={() => setConfirming(false)}>
              Non, la garder
            </Button>
          </Card>
        ) : (
          <Button variant="secondary" onClick={() => setConfirming(true)}>
            Annuler la commande
          </Button>
        ))}
    </div>
  );
}
