import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import { formatShortDay } from '../../../shared/lib/date';
import { formatXof } from '../../../shared/lib/money';
import { ApiError } from '../../../shared/api/client';
import { Button, Notice } from '../../../shared/ui';
import { StatusBadge } from '../../orders/status';
import { bulkNextStep, fetchAdminOrders, quickSettle } from '../api';
import type { AdminOrder } from '../api';
import styles from '../Admin.module.css';
import { usePageTitle } from '../../../shared/lib/usePageTitle';

const STEPS = [
  { value: 'new', label: 'À confirmer' },
  { value: 'confirmed', label: 'À préparer' },
  { value: 'preparing', label: 'À expédier' },
  { value: 'shipping', label: 'En livraison' },
  { value: 'delivered', label: 'Livrées' },
  { value: '', label: 'Toutes' },
] as const;

/** DEC-183 : étapes où « Étape suivante » s'applique, et le nom de l'étape suivante. */
const NEXT_LABEL: Record<string, string> = {
  new: 'Passer à « À préparer »',
  confirmed: 'Passer à « À expédier »',
  preparing: 'Passer à « En livraison »',
};

/** DEC-183 : « Livrée et payée » possible pour une commande en livraison ou livrée non payée. */
const SETTLEABLE = new Set(['shipping', 'delivered']);

/** A3 : file des commandes, les plus anciennes d'abord (filtres étape, zone, recherche). */
export function AdminOrdersPage() {
  usePageTitle('Commandes');
  const [params, setParams] = useSearchParams();
  const status = params.get('etape') ?? 'new';
  const zone = (params.get('zone') ?? '') as '' | 'dakar' | 'outside';
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [orders, setOrders] = useState<AdminOrder[] | null>(null);
  const [count, setCount] = useState(0);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const request = useRef(0);
  // DEC-183 : commandes cochées, transporteur pour l'expédition, message après une action.
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [carrierKind, setCarrierKind] = useState('visend_courier');
  const [carrierName, setCarrierName] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  const [settling, setSettling] = useState<AdminOrder | null>(null);
  const [wallet, setWallet] = useState<'wave' | 'orange_money'>('wave');
  const [reference, setReference] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const id = ++request.current;
    fetchAdminOrders({ status, zone, search })
      .then((page) => {
        if (id !== request.current) return;
        setOrders(page.results);
        setCount(page.count);
        setFailed(false);
      })
      .catch(() => {
        if (id === request.current) setFailed(true);
      });
  }, [status, zone, search, attempt]);

  const reload = () => setAttempt((n) => n + 1);

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function advanceSelected() {
    setBusy(true);
    setNotice(null);
    try {
      const carrier =
        status === 'preparing'
          ? { carrier_kind: carrierKind, carrier_name: carrierName }
          : undefined;
      const { results } = await bulkNextStep([...selected], carrier);
      const done = results.filter((r) => r.ok).length;
      const refused = results.length - done;
      setNotice({
        tone: refused ? 'danger' : 'success',
        text:
          `${done} commande${done > 1 ? 's' : ''} avancée${done > 1 ? 's' : ''}.` +
          (refused
            ? ` ${refused} n’a${refused > 1 ? 'ont' : ''} pas pu avancer : ouvrez-la pour voir pourquoi.`
            : ''),
      });
      setSelected(new Set());
      reload();
    } catch (err) {
      setNotice({
        tone: 'danger',
        text: err instanceof ApiError ? err.message : 'L’action n’a pas abouti. Réessayez.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function settle(order: AdminOrder) {
    setBusy(true);
    setNotice(null);
    try {
      await quickSettle(
        order.id,
        order.delivery.is_dakar ? undefined : { wallet, provider_reference: reference.trim() },
      );
      setNotice({ tone: 'success', text: `${order.code} : livrée et payée.` });
      setSettling(null);
      setReference('');
      reload();
    } catch (err) {
      setNotice({
        tone: 'danger',
        text: err instanceof ApiError ? err.message : 'L’action n’a pas abouti. Réessayez.',
      });
    } finally {
      setBusy(false);
    }
  }

  const bulkLabel = NEXT_LABEL[status];

  function set(key: string, value: string) {
    // Relecture du 22/12 (B-3) : toucher la pastille déjà active ne change aucun paramètre
    // d'URL, donc l'effet de chargement ne repart jamais si on a déjà vidé `orders` ici.
    // `etape` vaut « new » par défaut même sans paramètre (voir `status` plus haut).
    const current = key === 'etape' ? status : (params.get(key) ?? '');
    if (current === value) return;
    setOrders(null);
    setSelected(new Set()); // DEC-183 : la sélection ne survit pas à un changement de file
    setSettling(null);
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key === 'etape' && !value) next.set('etape', '');
    setParams(next, { replace: true });
  }

  return (
    <div className={styles.page}>
      <div className={styles.head}>
        <h1 className={styles.title}>Commandes</h1>
        {orders && (
          <span className={styles.muted}>
            {count} commande{count > 1 ? 's' : ''}
          </span>
        )}
      </div>
      <div className={styles.tools}>
        <input
          className={styles.search}
          type="search"
          aria-label="Rechercher une commande"
          placeholder="Code, client, téléphone ou vendeur"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setSelected(new Set());
          }}
        />
        <select
          className={styles.select}
          aria-label="Zone"
          value={zone}
          onChange={(e) => set('zone', e.target.value)}
        >
          <option value="">Toutes les zones</option>
          <option value="dakar">Dakar</option>
          <option value="outside">Hors de Dakar</option>
        </select>
      </div>
      <div className={styles.chips} role="group" aria-label="Filtrer par étape">
        {STEPS.map((step) => (
          <button
            key={step.value || 'all'}
            type="button"
            aria-pressed={status === step.value}
            onClick={() => set('etape', step.value)}
          >
            {step.label}
          </button>
        ))}
      </div>

      {notice && <Notice tone={notice.tone} title={notice.text} />}

      {bulkLabel && orders && orders.length > 0 && (
        <div className={styles.bulkBar}>
          <label className={styles.bulkAll}>
            <input
              type="checkbox"
              checked={selected.size === orders.length}
              onChange={(e) =>
                setSelected(e.target.checked ? new Set(orders.map((o) => o.id)) : new Set())
              }
            />
            Tout cocher
          </label>
          {status === 'preparing' && (
            <>
              <select
                className={styles.select}
                aria-label="Livreur"
                value={carrierKind}
                onChange={(e) => setCarrierKind(e.target.value)}
              >
                <option value="visend_courier">Livreur Access Digital Groupe</option>
                <option value="external_carrier">Transporteur extérieur</option>
              </select>
              {carrierKind === 'external_carrier' && (
                <input
                  className={styles.search}
                  aria-label="Nom du transporteur"
                  placeholder="Nom du transporteur"
                  value={carrierName}
                  onChange={(e) => setCarrierName(e.target.value)}
                />
              )}
            </>
          )}
          <Button disabled={selected.size === 0 || busy} onClick={() => void advanceSelected()}>
            {bulkLabel} ({selected.size})
          </Button>
        </div>
      )}

      {settling && (
        <div className={styles.settleBox} role="dialog" aria-label="Livrée et payée">
          <p>
            <strong>{settling.code}</strong> : livrée en entier, et{' '}
            {formatXof(settling.totals.to_announce_xof)} reçus ?
          </p>
          {!settling.delivery.is_dakar && (
            <>
              <select
                className={styles.select}
                aria-label="Moyen de paiement reçu"
                value={wallet}
                onChange={(e) => setWallet(e.target.value as 'wave' | 'orange_money')}
              >
                <option value="wave">Wave</option>
                <option value="orange_money">Orange Money</option>
              </select>
              <input
                className={styles.search}
                aria-label="Référence du paiement"
                placeholder="Référence du paiement reçu"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
              />
            </>
          )}
          <div className={styles.settleActions}>
            <Button
              disabled={busy || (!settling.delivery.is_dakar && !reference.trim())}
              onClick={() => void settle(settling)}
            >
              Confirmer
            </Button>
            <Button variant="secondary" onClick={() => setSettling(null)}>
              Annuler
            </Button>
          </div>
        </div>
      )}

      {failed ? (
        <div className={styles.state}>
          <p>Impossible de charger les commandes.</p>
          <Button variant="secondary" onClick={() => setAttempt((n) => n + 1)}>
            Réessayer
          </Button>
        </div>
      ) : orders === null ? (
        <p className={styles.muted} role="status">
          Chargement…
        </p>
      ) : orders.length === 0 ? (
        <p className={styles.state}>Aucune commande dans cette file.</p>
      ) : (
        <ul className={styles.rows}>
          {orders.map((order) => (
            <li key={order.id} className={bulkLabel ? styles.withCheck : undefined}>
              {bulkLabel && (
                <input
                  type="checkbox"
                  className={styles.rowCheck}
                  aria-label={`Sélectionner ${order.code}`}
                  checked={selected.has(order.id)}
                  onChange={() => toggle(order.id)}
                />
              )}
              <Link to={`/admin/commandes/${order.id}`} className={styles.row}>
                <span className={styles.rowTop}>
                  <strong>{order.customer.name}</strong>
                  <StatusBadge status={order.status} label={order.status_label} />
                </span>
                <span className={styles.rowMeta}>
                  {order.code} · {order.delivery.city} · vendeur {order.seller.full_name}
                </span>
                <span className={styles.rowMeta}>
                  {formatXof(order.totals.to_announce_xof)} · {formatShortDay(order.created_at)}
                </span>
                {order.cash?.overdue && <span className={styles.late}>Espèces en retard</span>}
              </Link>
              {SETTLEABLE.has(order.status) && (
                <div className={styles.quickActions}>
                  <Button
                    disabled={busy}
                    onClick={() => {
                      setNotice(null);
                      setSettling(order);
                    }}
                  >
                    Livrée et payée
                  </Button>
                  <Link to={`/admin/commandes/${order.id}`} className={styles.problemLink}>
                    Problème
                  </Link>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
