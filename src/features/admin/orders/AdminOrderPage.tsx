import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';

import { ApiError } from '../../../shared/api/client';
import { formatDayTime } from '../../../shared/lib/date';
import { formatXof } from '../../../shared/lib/money';
import { Button, Card, ChoiceGroup, Notice, TextField } from '../../../shared/ui';
import { formatInternational } from '../../auth/phone';
import { StatusBadge } from '../../orders/status';
import { fetchAdminOrder, fetchOrderJournal, markMissing, moveOrder } from '../api';
import type { AdminOrder, JournalEntry } from '../api';
import styles from '../Admin.module.css';
import { ConfirmAction } from '../Confirm';
import { CustomerReturnCard } from './CustomerReturnCard';
import { useIsStaff } from '../role';
import { Journal } from '../Journal';
import { MissingCard } from './MissingCard';
import { usePageTitle } from '../../../shared/lib/usePageTitle';

const STEP_BUTTONS: Record<string, string> = {
  confirmed: 'Confirmer la commande',
  preparing: 'Mettre en préparation',
  returned: 'Colis revenu au dépôt',
};

/** A3 : détail admin d'une commande. Les boutons d'étape viennent du serveur (next_steps). */
export function AdminOrderPage() {
  usePageTitle('Commande');
  const isStaff = useIsStaff();
  const { orderId = '' } = useParams();
  const [order, setOrder] = useState<AdminOrder | null>(null);
  const [journal, setJournal] = useState<JournalEntry[] | null>(null);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState<string>();
  const [carrierKind, setCarrierKind] = useState<'visend_courier' | 'external_carrier'>(
    'visend_courier',
  );
  const [carrierName, setCarrierName] = useState('');
  const [carrierError, setCarrierError] = useState<string>();

  const refreshJournal = useCallback(() => {
    fetchOrderJournal(orderId)
      .then(setJournal)
      .catch(() => setJournal([]));
  }, [orderId]);

  useEffect(() => {
    fetchAdminOrder(orderId)
      .then(setOrder)
      .catch((err: unknown) => {
        if (err instanceof ApiError && err.status === 404) setMissing(true);
      });
    refreshJournal();
  }, [orderId, refreshJournal]);

  async function move(step: string, carrier?: { carrier_kind: string; carrier_name: string }) {
    setError(undefined);
    try {
      setOrder(await moveOrder(orderId, step, carrier));
      refreshJournal();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'L’action n’a pas abouti. Réessayez.');
    }
  }

  const back = (
    <Link to="/admin/commandes" className={styles.back}>
      ← Commandes
    </Link>
  );
  if (missing) {
    return (
      <div className={styles.page}>
        {back}
        <p className={styles.state}>Commande introuvable.</p>
      </div>
    );
  }
  if (!order) {
    return (
      <div className={styles.page}>
        {back}
        <p className={styles.muted} role="status">
          Chargement…
        </p>
      </div>
    );
  }

  const steps = order.next_steps;
  return (
    <div className={styles.page}>
      {back}
      <div className={styles.head}>
        <h1 className={styles.title}>{order.customer.name}</h1>
        <StatusBadge status={order.status} label={order.status_label} />
      </div>
      <p className={styles.muted}>
        <strong>{order.code}</strong> · {order.delivery.city} · commandée le{' '}
        {formatDayTime(order.created_at)} · vendeur{' '}
        <Link className={styles.textLink} to={`/admin/vendeurs/${order.seller.id}`}>
          {order.seller.full_name}
        </Link>
      </p>
      <p className={styles.muted}>
        {order.client_confirmed_at
          ? `Le vendeur a appelé le client, qui confirme (${formatDayTime(order.client_confirmed_at)}).`
          : 'Confirmation du client par le vendeur non enregistrée (commande antérieure).'}
      </p>
      {error && <Notice tone="danger" title={error} />}
      {order.missing_choice_expected && (
        <Notice tone="danger" title="En attente du vendeur">
          Un produit manque. Le vendeur a été prévenu dans son espace et doit choisir : envoyer le
          reste ou annuler la commande.
        </Notice>
      )}

      <div className={styles.detail}>
        <div className={styles.column}>
          <Card>
            <h2 className={styles.cardTitle}>Produits</h2>
            <dl className={styles.facts}>
              {order.items.map((item) => (
                <div key={item.product_id}>
                  <dt>
                    {item.quantity} × {item.product_name}
                    {item.quantity_missing > 0 && ` (manquant : ${item.quantity_missing})`}
                    {item.quantity_kept !== null && ` (gardés : ${item.quantity_kept})`}
                  </dt>
                  <dd>{formatXof(item.unit_price_xof)} l’unité</dd>
                </div>
              ))}
              <div>
                <dt>Livraison</dt>
                <dd>{formatXof(order.totals.transport_xof)}</dd>
              </div>
              <div>
                <dt>À encaisser auprès du client</dt>
                <dd>{formatXof(order.totals.to_announce_xof)}</dd>
              </div>
              <div>
                <dt>Commission du vendeur</dt>
                <dd>{formatXof(order.totals.expected_commission_xof)}</dd>
              </div>
            </dl>
          </Card>

          <Card>
            <h2 className={styles.cardTitle}>Client</h2>
            <dl className={styles.facts}>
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
              {order.carrier.name && (
                <div>
                  <dt>
                    {order.carrier.kind === 'external_carrier'
                      ? 'Transporteur'
                      : 'Livreur Access Digital Groupe'}
                  </dt>
                  <dd>{order.carrier.name}</dd>
                </div>
              )}
            </dl>
          </Card>
        </div>

        <div className={styles.column}>
          <div className={styles.actions}>
            {steps
              .filter((s) => STEP_BUTTONS[s])
              .map((s) => (
                <ConfirmAction
                  key={s}
                  label={STEP_BUTTONS[s] ?? s}
                  question={<p>{STEP_BUTTONS[s]} ?</p>}
                  confirmLabel="Oui"
                  onConfirm={() => move(s)}
                />
              ))}
            {steps.includes('shipping') && (
              <Card>
                <h2 className={styles.cardTitle}>Expédier</h2>
                <ChoiceGroup
                  legend="Qui livre ?"
                  name="carrier"
                  value={carrierKind}
                  onChange={setCarrierKind}
                  options={[
                    { value: 'visend_courier', label: 'Livreur Access Digital Groupe' },
                    { value: 'external_carrier', label: 'Transporteur' },
                  ]}
                />
                <TextField
                  label={
                    carrierKind === 'visend_courier' ? 'Nom du livreur' : 'Nom du transporteur'
                  }
                  value={carrierName}
                  error={carrierError}
                  onChange={(e) => {
                    setCarrierName(e.target.value);
                    setCarrierError(undefined);
                  }}
                />
                <Button
                  arrow
                  onClick={() => {
                    if (!carrierName.trim()) {
                      setCarrierError('Indiquez qui livre ce colis.');
                      return;
                    }
                    void move('shipping', {
                      carrier_kind: carrierKind,
                      carrier_name: carrierName.trim(),
                    });
                  }}
                >
                  Expédier le colis
                </Button>
              </Card>
            )}
            {['confirmed', 'preparing', 'shipping'].includes(order.status) && (
              <Link className={styles.textLink} to={`/admin/commandes/${order.id}/etiquette`}>
                Imprimer l’étiquette du colis →
              </Link>
            )}
            {(order.status === 'shipping' || order.status === 'delivered') && (
              <Link
                className={styles.textLink}
                to={
                  order.delivery.is_dakar
                    ? `/admin/livraisons/${order.id}`
                    : `/admin/livraisons/hors-dakar/${order.id}`
                }
              >
                Saisir la livraison ou l’encaissement →
              </Link>
            )}
            {steps.includes('cancelled') && (
              <ConfirmAction
                label="Annuler la commande"
                variant="secondary"
                question={
                  <p>Annuler cette commande ? Le stock réservé est libéré. Action définitive.</p>
                }
                confirmLabel="Oui, annuler"
                onConfirm={() => move('cancelled')}
              />
            )}
          </div>
          {order.can_mark_missing && (
            <MissingCard
              order={order}
              onConfirm={async (missing) => {
                setOrder(await markMissing(orderId, missing));
                refreshJournal();
              }}
            />
          )}
          {order.commission && !isStaff && (
            <CustomerReturnCard
              order={order}
              onDone={(updated) => {
                setOrder(updated);
                refreshJournal();
              }}
            />
          )}
          <Journal entries={journal} />
        </div>
      </div>
    </div>
  );
}
